/* Gitee update source — registers a second update-check channel backed by the
   Gitee mirror. checkUpdate() queries every registered source and takes the
   newest version, so this works as both a fallback and a parallel source. */

const MIRROR = "https://gitee.com/api/v5/repos/brook-hum/opencode-token-daily";
const PAGE = "https://gitee.com/brook-hum/opencode-token-daily";

export function activate(otd) {
  otd.registerUpdateSource({
    id: "gitee",
    label: "Gitee",
    async fetchLatest() {
      // Preferred: GitHub-style releases on the mirror (works once the first
      // stable release exists there).
      const r = await fetch(MIRROR + "/releases/latest", { cache: "no-store" });
      if (r.ok) {
        const rel = await r.json();
        const v = String(rel.tag_name || "").replace(/^[vV]/, "v");
        if (v) return { version: v, url: rel.html_url || PAGE + "/releases" };
      } else if (r.status !== 404) {
        throw new Error("HTTP " + r.status);
      }
      // Fallback: newest tag (mirrors the repo's tag-based beta history).
      const t = await fetch(MIRROR + "/tags?per_page=1", { cache: "no-store" });
      if (!t.ok) throw new Error("HTTP " + t.status);
      const tags = await t.json();
      if (!Array.isArray(tags) || !tags.length) return { version: "", url: "" };
      const v = String(tags[0].name || "").replace(/^[vV]/, "v");
      return { version: v, url: PAGE + "/tags" };
    },
  });

  return {
    deactivate() {
      otd.unregisterUpdateSource("gitee");
    },
  };
}
