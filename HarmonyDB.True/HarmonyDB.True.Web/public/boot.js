// The theme and the size this browser chose, put on the page before it is drawn: no flash of others (src/theme.ts, src/scale.ts).
(function () {
    var theme = localStorage.getItem('theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    var scale = Number(localStorage.getItem('scale'));
    if (scale) document.documentElement.style.setProperty('--ui-scale', scale);
})();
