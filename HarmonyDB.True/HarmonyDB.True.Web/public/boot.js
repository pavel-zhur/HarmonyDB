// The theme this browser chose, put on the page before it is drawn: no flash of the other one (src/theme.ts).
(function () {
    var theme = localStorage.getItem('theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
})();
