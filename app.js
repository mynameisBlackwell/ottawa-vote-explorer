const PAGE_SIZE = 16;
const MAYOR = "M. Sutcliffe";
const DATA_VERSION = "reviewed-audit-9";
const state = {
  motions: [],
  excludedMotions: [],
  campaigns: [],
  category: "all",
  year: "all",
  query: "",
  shown: PAGE_SIZE,
};
const $ = (selector) => document.querySelector(selector);
const formatNumber = (value) => new Intl.NumberFormat("en-CA").format(value);

function motionKey(record) {
  return [
    record.date,
    record.meeting_id,
    record.meeting_name,
    record.source_url,
    record.agenda_item_number,
    record.motion_number,
  ].join("|");
}

function compareMotions(left, right) {
  return left.date.localeCompare(right.date)
    || left.meeting_name.localeCompare(right.meeting_name)
    || String(left.agenda_item_number || "").localeCompare(
      String(right.agenda_item_number || ""), "en", { numeric: true },
    )
    || Number(left.motion_number || 0) - Number(right.motion_number || 0);
}

async function loadData() {
  const [rowsResponse, motionsResponse, summaryResponse, campaignsResponse] = await Promise.all([
    fetch(`data/ottawa_all_votes_since_2022.json?v=${DATA_VERSION}`, { cache: "no-store" }),
    fetch(`data/ottawa_environmental_motions.json?v=${DATA_VERSION}`, { cache: "no-store" }),
    fetch(`data/ottawa_all_votes_summary_since_2022.json?v=${DATA_VERSION}`, { cache: "no-store" }),
    fetch(`data/campaign_commitments.json?v=${DATA_VERSION}`, { cache: "no-store" }),
  ]);
  for (const response of [rowsResponse, motionsResponse, summaryResponse, campaignsResponse]) {
    if (!response.ok) throw new Error(`Data request failed: HTTP ${response.status}`);
  }
  const [rows, candidates, summary, campaigns] = await Promise.all([
    rowsResponse.json(),
    motionsResponse.json(),
    summaryResponse.json(),
    campaignsResponse.json(),
  ]);
  if (!Array.isArray(rows) || !Array.isArray(candidates) || !Array.isArray(campaigns)) {
    throw new Error("Vote archive, environmental index, or campaign commitments have an invalid format.");
  }

  const rowsByMotion = new Map();
  rows.forEach((row) => {
    const key = motionKey(row);
    if (!rowsByMotion.has(key)) rowsByMotion.set(key, []);
    rowsByMotion.get(key).push(row);
  });
  const reviewedVotes = candidates.map((candidate) => {
    const votes = rowsByMotion.get(motionKey(candidate)) || [];
    const mayorVote = votes.find((vote) => (
      vote.member_role === "Mayor" && vote.member_name === MAYOR
    ));
    if (!mayorVote) return null;
    return {
      ...candidate,
      domId: `vote-${candidate.source_motion_id}`,
      vote: mayorVote.member_vote,
      source_url: mayorVote.source_url || candidate.source_url || "",
      meeting_name: mayorVote.meeting_name || candidate.meeting_name || "",
      agenda_item_title: mayorVote.agenda_item_title || candidate.agenda_item_title || "",
      motion_summary: mayorVote.motion_summary || candidate.motion_summary || "",
      motion_text: mayorVote.motion_text || candidate.motion_text || "",
    };
  }).filter(Boolean).sort(compareMotions);
  if (reviewedVotes.some((motion) => motion.environmental_review_status !== "reviewed")) {
    throw new Error("At least one environmental-screen candidate has not been reviewed.");
  }
  state.motions = reviewedVotes.filter((motion) => motion.environmental_included);
  state.excludedMotions = reviewedVotes.filter((motion) => !motion.environmental_included);
  state.campaigns = campaigns;
  for (const campaign of campaigns) {
    if (!campaign.id || !campaign.topic || !campaign.campaign_statement
      || !campaign.claim_headline || !campaign.tracker_statement || !Array.isArray(campaign.progress)
      || !Array.isArray(campaign.votes)
      || !Array.isArray(campaign.campaign_sources) || !Array.isArray(campaign.tracker_sources)) {
      throw new Error(`Campaign comparison "${campaign.id || "unknown"}" has an invalid evidence format.`);
    }
    for (const entry of campaign.progress) {
      if (!entry.claim || !entry.status || !entry.status_label || !entry.as_of
        || !entry.detail || !Array.isArray(entry.sources) || entry.sources.length === 0) {
        throw new Error(`Campaign comparison "${campaign.id}" has an invalid progress entry.`);
      }
    }
    for (const vote of campaign.votes) {
      if (!vote.source_motion_id || !vote.context
        || !state.motions.some((motion) => motion.source_motion_id === vote.source_motion_id)) {
        throw new Error(`Campaign comparison "${campaign.id}" does not match a mayoral vote in the saved archive.`);
      }
    }
  }

  const years = [...new Set(state.motions.map((motion) => motion.date.slice(0, 4)))].sort();
  $("#yearSelect").innerHTML = '<option value="all">All years</option>'
    + years.map((year) => `<option value="${year}">${year}</option>`).join("");
  const firstMayorVote = state.motions[0]?.date || summary.start_date || "Unknown";
  const lastMayorVote = state.motions[state.motions.length - 1]?.date || summary.end_date || "Unknown";
  $("#coverageRange").textContent = `${firstMayorVote} — ${lastMayorVote}`;

  renderReviewExclusions();
  renderCampaigns();
  bindControls();
  render();
}

function bindControls() {
  $("#categoryFilters").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-category]");
    if (!button) return;
    state.category = button.dataset.category;
    $("#categoryFilters").querySelectorAll("button").forEach((chip) => {
      const active = chip === button;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    resetPagination();
    render();
  });
  $("#yearSelect").addEventListener("change", (event) => {
    state.year = event.target.value;
    resetPagination();
    render();
  });
  $("#searchInput").addEventListener("input", (event) => {
    state.query = event.target.value.trim().toLocaleLowerCase();
    resetPagination();
    render();
  });
  $("#showMore").addEventListener("click", () => {
    const motions = filteredMotions();
    state.shown = state.shown >= motions.length
      ? PAGE_SIZE
      : Math.min(state.shown + PAGE_SIZE, motions.length);
    renderList(motions);
  });
  $("#campaignList").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-source-motion-id]");
    if (!button) return;
    showRelatedVote(button.dataset.sourceMotionId);
  });
}

function renderCampaigns() {
  $("#campaignList").innerHTML = state.campaigns.map((campaign) => {
    const votes = campaign.votes.map((entry) => {
      const motion = state.motions.find((item) => item.source_motion_id === entry.source_motion_id);
      if (!motion) throw new Error(`Campaign comparison "${campaign.id}" references a missing vote.`);
      const vote = String(motion.vote || "").toLowerCase();
      const voteLabel = vote === "for" ? "FOR" : vote === "against" ? "AGAINST" : motion.vote || "UNRECORDED";
      const voteClass = vote === "for" ? "vote-for" : vote === "against" ? "vote-against" : "vote-other";
      const minutesStatus = entry.minutes_status === "matched"
        ? "City-minutes audit: tracker roll call matched"
        : "City-minutes audit: no member-level roll call to compare";
      return `<div class="evidence-vote">
        <div class="evidence-vote-heading"><time datetime="${escapeAttribute(motion.date)}">${escapeHtml(formatDate(motion.date))}</time><span class="vote-pill ${voteClass}">${escapeHtml(voteLabel)}</span></div>
        <p class="evidence-agenda-title"><strong>City agenda item:</strong> ${escapeHtml(motion.agenda_item_title || "Title unavailable in saved record")}</p>
        <p>${escapeHtml(entry.context)}</p>
        <p class="minutes-status" data-status="${escapeAttribute(entry.minutes_status)}">${minutesStatus}</p>
        <button type="button" class="related-link" data-source-motion-id="${escapeAttribute(motion.source_motion_id)}">Open this vote in the record <span aria-hidden="true">↓</span></button>
      </div>`;
    }).join("");
    return `<article class="campaign-comparison">
      <h3>${escapeHtml(campaign.topic)}</h3>
      <p class="campaign-headline">${escapeHtml(campaign.claim_headline)}</p>
      <div class="comparison-columns">
        <section class="evidence-cell">
          <h4>Campaign claim</h4>
          <p>${escapeHtml(campaign.campaign_statement)}</p>
          ${renderEvidenceSources(campaign.campaign_sources, "Campaign sources")}
        </section>
        <section class="evidence-cell">
          <h4>Latest evidence &amp; status</h4>
          ${renderProgress(campaign.progress)}
          <p class="tracker-nuance">${escapeHtml(campaign.tracker_statement)}</p>
          ${renderEvidenceSources(campaign.tracker_sources, "Tracker sources")}
        </section>
        <section class="evidence-cell">
          <h4>Sutcliffe’s recorded votes</h4>
          ${votes}
        </section>
      </div>
    </article>`;
  }).join("");
}

function renderProgress(entries) {
  return `<div class="progress-list">${entries.map((entry) => `
    <details class="progress-entry">
      <summary>
        <span class="progress-badge" data-status="${escapeAttribute(entry.status)}">${escapeHtml(entry.status_label)}</span>
        <span class="progress-claim">${escapeHtml(entry.claim)}</span>
        <small>${escapeHtml(entry.as_of)}</small>
      </summary>
      <p>${escapeHtml(entry.detail)}</p>
      ${renderEvidenceSources(entry.sources, "Progress sources")}
    </details>`).join("")}</div>`;
}

function renderEvidenceSources(sources, label) {
  const links = sources.map((source) => {
    const url = safeExternalUrl(source.url);
    return url
      ? `<li><a href="${escapeAttribute(url)}" target="_blank" rel="noopener">${escapeHtml(source.label)} ↗</a></li>`
      : "";
  }).join("");
  if (!links) return "";
  return `<details class="evidence-sources"><summary>${label}</summary><ul>${links}</ul></details>`;
}

function showRelatedVote(sourceMotionId) {
  state.category = "all";
  state.year = "all";
  state.query = "";
  $("#yearSelect").value = "all";
  $("#searchInput").value = "";
  $("#categoryFilters").querySelectorAll("button").forEach((chip) => {
    const active = chip.dataset.category === "all";
    chip.classList.toggle("is-active", active);
    chip.setAttribute("aria-pressed", String(active));
  });
  const motions = filteredMotions();
  const targetIndex = motions.findIndex((motion) => motion.source_motion_id === sourceMotionId);
  if (targetIndex < 0) throw new Error(`Campaign-linked vote is unavailable: ${sourceMotionId}`);
  state.shown = Math.max(PAGE_SIZE, targetIndex + 1);
  render();
  const target = document.getElementById(`vote-${sourceMotionId}`);
  if (!target) throw new Error(`Campaign-linked vote was not rendered: ${sourceMotionId}`);
  target.classList.add("motion-highlight");
  target.scrollIntoView({ behavior: "smooth", block: "center" });
}

function formatDate(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-CA", {
    year: "numeric", month: "short", day: "numeric",
  });
}

function resetPagination() {
  state.shown = PAGE_SIZE;
}

function filteredMotions() {
  return state.motions.filter((motion) => {
    if (state.year !== "all" && !motion.date.startsWith(state.year)) return false;
    if (state.category !== "all" && !(motion.environment_categories || [])
      .some((category) => category.id === state.category)) return false;
    if (state.query) {
      const text = [
        motion.agenda_item_title,
        motion.motion_text,
        motion.motion_summary,
        ...(motion.environment_terms || []),
      ].join(" ").toLocaleLowerCase();
      if (!text.includes(state.query)) return false;
    }
    return true;
  });
}

function render() {
  const motions = filteredMotions();
  const forCount = motions.filter((motion) => motion.vote?.toLowerCase() === "for").length;
  const againstCount = motions.filter((motion) => motion.vote?.toLowerCase() === "against").length;
  const total = motions.length;
  $("#voteTotal").textContent = formatNumber(total);
  $("#forCount").textContent = formatNumber(forCount);
  $("#againstCount").textContent = formatNumber(againstCount);
  $("#forBar").style.width = `${total ? (forCount / total) * 100 : 0}%`;
  $("#againstBar").style.width = `${total ? (againstCount / total) * 100 : 0}%`;
  renderList(motions);
}

function renderList(motions = filteredMotions()) {
  const shown = motions.slice(0, state.shown);
  $("#resultCount").textContent = `${formatNumber(motions.length)} ${motions.length === 1 ? "vote" : "votes"}`;
  $("#motionList").innerHTML = shown.length
    ? shown.map(renderMotion).join("")
    : '<p class="empty-state">No votes match these filters.</p>';
  const showMore = $("#showMore");
  showMore.hidden = motions.length <= PAGE_SIZE;
  showMore.textContent = shown.length >= motions.length ? "Show less votes" : "Show more votes";
  showMore.setAttribute("aria-expanded", String(shown.length >= motions.length));
}

function renderMotion(motion) {
  const topic = motion.environment_categories?.[0];
  const vote = String(motion.vote || "").toLowerCase();
  const voteLabel = vote === "for" ? "FOR" : vote === "against" ? "AGAINST" : motion.vote || "UNRECORDED";
  const voteClass = vote === "for" ? "vote-for" : vote === "against" ? "vote-against" : "vote-other";
  const title = motion.motion_summary || "Vote summary unavailable in saved record";
  const date = formatDate(motion.date);
  const item = motion.agenda_item_number ? `Item ${motion.agenda_item_number}` : "";
  const agendaTitle = motion.agenda_item_title
    ? `<p class="agenda-item-title"><strong>City agenda item:</strong> ${escapeHtml(motion.agenda_item_title)}</p>`
    : '<p class="agenda-item-title">City agenda title unavailable in saved record.</p>';
  const sourceUrl = safeExternalUrl(motion.source_url);
  const motionText = motion.motion_text
    ? `<details class="motion-detail"><summary>Archived motion text &amp; official source</summary><p class="motion-detail-note">The vote archive's motion text may be abbreviated. The City agenda title is shown separately above.</p><p>${escapeHtml(motion.motion_text)}</p>${sourceUrl ? `<a href="${escapeAttribute(sourceUrl)}" target="_blank" rel="noopener">Open official meeting record ↗</a>` : ""}</details>`
    : sourceUrl
      ? `<a class="source-link" href="${escapeAttribute(sourceUrl)}" target="_blank" rel="noopener">Official meeting record ↗</a>`
      : "";
  const relevanceLabel = motion.environmental_relevance === "direct"
    ? "Reviewed · direct connection"
    : motion.environmental_relevance === "indirect"
      ? "Reviewed · indirect connection"
      : "Keyword match · not individually reviewed";
  const explanation = motion.environmental_screen_explanation
    || "This record matched the environmental keyword screen. The match needs review before drawing a conclusion about its environmental relevance.";
  return `<article class="motion-card" id="${escapeAttribute(motion.domId)}">
    <div class="motion-date">${escapeHtml(date)}${item ? `<span>${escapeHtml(item)}</span>` : ""}</div>
    <div class="motion-content">
      ${topic ? `<span class="topic-tag">${escapeHtml(topic.label)}</span>` : ""}
      <span class="motion-source-label">HowTheyVoted.ca vote summary</span>
      <h3>${escapeHtml(title)}</h3>
      ${agendaTitle}
      <p class="classification-explanation"><strong>${relevanceLabel}:</strong> ${escapeHtml(explanation)}</p>
      <p class="meeting-name">${escapeHtml(motion.meeting_name || "Ottawa City Council")}</p>
      ${motionText}
    </div>
    <div class="vote-result ${voteClass}"><span>${escapeHtml(voteLabel)}</span><small>the motion</small></div>
  </article>`;
}

function renderReviewExclusions() {
  const exclusions = [...state.excludedMotions].sort(compareMotions);
  $("#reviewExclusionSummary").textContent =
    `${formatNumber(exclusions.length)} candidate records excluded after review`;
  $("#reviewExclusionsList").innerHTML = exclusions.map((motion) => {
    const title = motion.motion_summary || motion.agenda_item_title || "Motion title unavailable";
    const sourceUrl = safeExternalUrl(motion.source_url);
    const sourceLink = sourceUrl
      ? ` <a href="${escapeAttribute(sourceUrl)}" target="_blank" rel="noopener">Official meeting record ↗</a>`
      : "";
    return `<p><strong>${escapeHtml(formatDate(motion.date))} · ${escapeHtml(title)}:</strong> ${escapeHtml(motion.environmental_screen_explanation)}${sourceLink}</p>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;",
  })[character]);
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, "&quot;").replace(/`/g, "&#96;");
}

function safeExternalUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}

loadData().catch((error) => {
  const message = `Could not load the vote record: ${escapeHtml(error.message)}. Start the project with <code>ottawa-vote-chat/start.command</code>.`;
  $("#campaignList").innerHTML = `<p class="error-state">${message}</p>`;
  $("#motionList").innerHTML = `<p class="error-state">${message}</p>`;
});
