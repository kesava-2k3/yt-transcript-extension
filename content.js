chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action !== "getTranscript") return true;

  (async () => {
    try {
      // Get video ID from URL
      const videoId = new URLSearchParams(window.location.search).get("v");
      if (!videoId) {
        sendResponse({ error: "Not a YouTube video page." });
        return;
      }

      // Get the innertube API key and client info from the page
      const ytConfig = window.ytcfg?.data_ || {};
      const apiKey = ytConfig.INNERTUBE_API_KEY || "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
      const clientVersion = ytConfig.INNERTUBE_CLIENT_VERSION || "2.20240101.00.00";

      // Step 1: Get the list of available transcripts
      const playerResponse = await fetch(
        `https://www.youtube.com/youtubei/v1/get_transcript?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            context: {
              client: {
                clientName: "WEB",
                clientVersion: clientVersion,
                hl: "en",
                gl: "US"
              }
            },
            params: btoa(`\n\x0b${videoId}`)
          })
        }
      );

      // Step 2: Use timedtext API directly (most reliable method)
      const pageHtml = document.documentElement.innerHTML;

      // Extract caption tracks from page source
      const captionMatch = pageHtml.match(/"captionTracks":(\[.*?\])/);
      if (!captionMatch) {
        sendResponse({ error: "This video has no captions/transcript available." });
        return;
      }

      const tracks = JSON.parse(captionMatch[1]);
      // Prefer English, fallback to first available
      const track = tracks.find(t => t.languageCode === "en" && !t.kind) 
                 || tracks.find(t => t.languageCode === "en") 
                 || tracks[0];

      if (!track?.baseUrl) {
        sendResponse({ error: "No caption track URL found." });
        return;
      }

      // Step 3: Fetch the actual transcript XML
      const xmlRes = await fetch(track.baseUrl + "&fmt=json3");
      const data = await xmlRes.json();

      const events = data.events || [];
      let lines = [];

      events.forEach(event => {
        if (!event.segs) return;
        const text = event.segs.map(s => s.utf8 || "").join("").replace(/\n/g, " ").trim();
        if (!text || text === " ") return;

        const totalSec = Math.floor((event.tStartMs || 0) / 1000);
        const mins = Math.floor(totalSec / 60);
        const secs = String(totalSec % 60).padStart(2, "0");
        const timestamp = `${mins}:${secs}`;

        lines.push(`[${timestamp}] ${text}`);
      });

      if (!lines.length) {
        sendResponse({ error: "Transcript was empty." });
        return;
      }

      sendResponse({ transcript: lines.join("\n") });

    } catch (e) {
      sendResponse({ error: "Error: " + e.message });
    }
  })();

  return true;
});
