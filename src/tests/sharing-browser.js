document.addEventListener("DOMContentLoaded", async () => {
  const result = document.createElement("pre");
  result.id = "test-result";
  document.body.appendChild(result);

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (document.querySelector(".share-actions, .no-results")) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    const search = document.getElementById("activity-search");
    const name = 'Chess & Games "Club" #1';
    const cards = () => document.querySelectorAll(".activity-card");

    if (new URLSearchParams(location.search).get("activity") === "Missing") {
      check(document.querySelector(".no-results"), "Missing activity should show no results");
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      check(cards().length === 2, "Clearing search should show all activities");
    } else {
      check(cards().length === 1, "Shared link should select exactly one activity");
      check(search.value === name, "Shared activity should appear in search");
      const card = cards()[0];
      check(card.querySelector("h4").textContent === name, "Wrong activity selected");

      const whatsapp = new URL(card.querySelector(".share-whatsapp").href);
      const facebook = new URL(card.querySelector(".share-facebook").href);
      const sharedUrl = new URL(facebook.searchParams.get("u"));
      check(sharedUrl.searchParams.get("activity") === name, "Activity name was not preserved");
      check([...sharedUrl.searchParams].length === 1 && !sharedUrl.hash, "Link contains unrelated state");
      check(whatsapp.searchParams.get("text").includes(sharedUrl.href), "WhatsApp link is incorrect");
      check(!whatsapp.searchParams.get("text").includes("student@example.com"), "Shared text includes a participant");
      check(card.querySelector(".share-facebook").rel.includes("noopener"), "Social link should be isolated");

      let copied;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => { copied = text; } },
      });
      card.querySelector(".copy-link").click();
      await Promise.resolve();
      check(copied === sharedUrl.href, "Copy button copied the wrong link");
      check(card.querySelector(".share-status").textContent === "Link copied.", "Copy success was not announced");

      let prompted;
      navigator.clipboard.writeText = async () => { throw new Error("Denied"); };
      window.prompt = (message, value) => { prompted = value; };
      card.querySelector(".copy-link").click();
      await Promise.resolve();
      await Promise.resolve();
      check(prompted === sharedUrl.href, "Copy failure should offer the link manually");
      check(card.querySelector(".share-status").textContent.includes("Could not copy"), "Copy failure was not announced");

      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      check(cards().length === 2, "Clearing search should show all activities");
      check([...cards()].every((item) => item.querySelector(".copy-link")), "Every card should offer sharing");
    }

    result.textContent = "PASS";
  } catch (error) {
    result.textContent = `FAIL: ${error.message}`;
  }
});
