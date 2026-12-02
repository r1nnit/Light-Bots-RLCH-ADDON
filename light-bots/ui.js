// Light Bots - game window part: a "Light bots" section in the Setup tab.
(function () {
  var ID = "light-bots";
  var busy = false;

  function on() { return !window.__hubPlusOn || window.__hubPlusOn(ID); }
  function mine() { return (S && S.career && S.lightBots) || null; }

  var CHOICES = [[30, "30 a second"], [60, "60 a second"], [0, "All (up to 120)"]];

  function sectionHtml(s) {
    var btns = CHOICES.map(function (o) {
      var picked = s.predictions === o[0];
      return '<button type="button" class="btn ' + (picked ? "primary" : "ghost") + '" data-action="lb-set" data-value="' + o[0] +
        '" aria-pressed="' + picked + '"' + (busy ? " disabled" : "") + ">" + esc(tl(o[1])) + (picked ? " &check;" : "") + "</button>";
    }).join("");
    return '<section class="doc-section lb-section">' +
      '<h2 class="doc-section-title">' + esc(tl("Light bots")) + "</h2>" +
      '<p class="doc-intro">' + esc(tl("For slower PCs. Every bot gets the newest game state instead of a backlog of old ones, and fewer of RLBot's large ball predictions, so it keeps up with the game. The bots themselves and their strength don't change. Applies from the next match you launch.")) + "</p>" +
      '<div style="margin-top:14px"><div class="doc-platform-k" style="margin-bottom:6px">' + esc(tl("Ball predictions sent to each bot")) + "</div>" +
      '<div class="btnrow">' + btns + "</div>" +
      '<p class="doc-intro">' + esc(tl("30 is lightest and is enough for the bots to play well. Pick All to send every one, as without this addon.")) + "</p></div>" +
      (s.log ? '<p class="doc-intro">' + esc(tl("Each match writes how often each bot was behind to {file}.", { file: s.log })) + "</p>" : "") +
      "</section>";
  }

  var origDoctor = doctorHtml;
  doctorHtml = function () {
    var html = origDoctor.apply(this, arguments);
    var s = mine();
    if (!s || !on()) return html;
    try {
      var add = sectionHtml(s);
      // After the Appearance section (the one with the dark mode button), else after the first section.
      var dark = html.indexOf('data-action="toggle-career-dark"');
      var end = html.indexOf("</section>", dark >= 0 ? dark : 0);
      if (end < 0) return html + add;
      end += "</section>".length;
      return html.slice(0, end) + add + html.slice(end);
    } catch (e) {
      console.error("[light-bots]", e);
      return html;
    }
  };

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-action="lb-set"]');
    if (!el || busy || !mine()) return;
    var value = Number(el.dataset.value);
    busy = true;
    render();
    hubPlus.call(ID, "save", { key: "predictions", value: value }).then(function (res) {
      busy = false;
      if (res && res.ok && res.result && res.result.saved) {
        if (res.snapshot) S = res.snapshot;
      } else {
        showToast((res && res.locked && res.error) || tl("Could not save the Light bots setting."), "error");
      }
      render();
    }, function () {
      busy = false;
      showToast(tl("Could not save the Light bots setting."), "error");
      render();
    });
  });
})();
