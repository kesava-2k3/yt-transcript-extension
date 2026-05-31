const fetchBtn = document.getElementById("fetchBtn");
const copyBtn  = document.getElementById("copyBtn");
const textarea = document.getElementById("transcript");
const status   = document.getElementById("status");

fetchBtn.addEventListener("click", async () => {
  status.textContent = "Extracting...";
  fetchBtn.disabled = true;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab.url || !tab.url.includes("youtube.com/watch")) {
    status.textContent = "⚠ Please open a YouTube video first.";
    fetchBtn.disabled = false;
    return;
  }

  chrome.tabs.sendMessage(tab.id, { action: "getTranscript" }, (response) => {
    fetchBtn.disabled = false;

    if (chrome.runtime.lastError) {
      status.textContent = "❌ Could not connect. Refresh the YouTube page and try again.";
      return;
    }

    if (response.error) {
      status.textContent = "❌ " + response.error;
      return;
    }

    textarea.value = response.transcript;
    const lineCount = response.transcript.split("\n").length;
    status.textContent = `✅ Got ${lineCount} lines. Ready to copy!`;
  });
});

copyBtn.addEventListener("click", () => {
  if (!textarea.value) return;
  navigator.clipboard.writeText(textarea.value).then(() => {
    copyBtn.textContent = "✔ Copied!";
    copyBtn.classList.add("copied");
    setTimeout(() => {
      copyBtn.textContent = "⎘ Copy";
      copyBtn.classList.remove("copied");
    }, 2000);
  });
});
