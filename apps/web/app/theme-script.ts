export const themeKey = "graphsmart.theme";

/** Runs in the page head before anything is drawn, so a dark page never flashes white. */
export const themeScript = `try{var t=localStorage.getItem("${themeKey}")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;
