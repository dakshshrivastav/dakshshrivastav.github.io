// Last-known-good GitHub snapshot — fallback only, never the primary source.
//
// dashboard.js prefers live data (api.github.com, then the ungh.cc proxy for
// repos, then a persistent localStorage cache). This snapshot is rendered
// only when every live source fails for a piece — e.g. the visitor's egress
// IP has exhausted GitHub's unauthenticated 60 req/hr API quota — so the
// stat tiles and the "Contributed to …" line never show placeholders/blanks.
//
// Refresh occasionally: fetch /users/dakshshrivastav/repos (count + stars)
// and /events/public (rank contributed repos by event count, as
// renderRepos does), then update the three fields below together.
window.FmGithubSnapshot = {
  updated: "2026-12-07",
  reposCount: 14,
  stars: 11,
  contributed: [
    "rabfulton/ChatGTK",
    "xevrion/gyotaku",
    "janestreet/agent_skills",
    "LangerSword/gitone",
    "LangerSword/mosaic",
    "meshery/meshery",
    "sudoamr/pumi",
    "dakshshrivastav/rustloop",
    "joshpuckett/allo",
    "elementary/granite",
    "darlinghq/darling",
  ],
};
