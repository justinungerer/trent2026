'use strict';

(function () {
  var params = new URLSearchParams(location.search);
  var runId = params.get('runId');
  if (window.parent === window || !params.has('sequence') || !runId) return;

  function restartMinigame() {
    window.parent.postMessage({ type: 'trent:restart-minigame', runId: runId }, location.origin);
  }

  function addRestartButton(selector, retryLabel) {
    var retry = document.querySelector(selector);
    if (!retry) return;
    if (retryLabel) retry.textContent = retryLabel;
    // Standalone games still offer Give up. In the campaign, retry directly
    // through the level's normal start handler, without reopening the briefing.
    if (retry.id === 'give-up') {
      retry.addEventListener('click', function (event) {
        event.stopImmediatePropagation();
        document.getElementById('start').click();
      }, true);
    }
    var restart = document.createElement('button');
    restart.type = 'button';
    restart.className = 'ghost';
    restart.textContent = 'Restart Minigame';
    restart.addEventListener('click', restartMinigame);
    retry.after(restart);
  }

  addRestartButton('#pause-sheet #restart, #pause-sheet #give-up', 'Retry Level');
  addRestartButton('#lose-sheet #retry-lose, #out-sheet #out-retry, #lose-sheet #retry, #lose-sheet #again');
  var sharedSheetAction = document.querySelector('#sheet #action, #panel #start');
  if (sharedSheetAction) {
    var restart = document.createElement('button');
    restart.type = 'button';
    restart.id = 'restart-sequence';
    restart.textContent = 'Restart Minigame';
    restart.hidden = true;
    restart.addEventListener('click', restartMinigame);
    var retry = document.createElement('button');
    retry.id = 'retry-current';
    retry.textContent = 'Retry Level';
    retry.type = 'button';
    retry.hidden = true;
    retry.addEventListener('click', function () {
      window.dispatchEvent(new Event('trent:retry-level'));
    });
    sharedSheetAction.after(retry, restart);
    new MutationObserver(function () {
      retry.hidden = restart.hidden || !/^Resume/i.test(sharedSheetAction.textContent.trim());
    }).observe(restart, { attributes: true, attributeFilter: ['hidden'] });
  }
}());
