
/* V16 (owner, 16 December 2026): the open tab's area, so small labels and
   icon chips on that screen take its quiet hue (v16.css). Tabs that mix
   several things (Home, School, Overview) stay neutral. */
(function () {
  const AREA = {
    grades: "marks", mygrades: "marks", gradebook: "marks", t_marks: "marks", p_progress: "marks",
    office: "attendance", t_reg: "attendance",
    timetable: "learning",
    texts: "messages", notices: "messages", p_msgs: "messages", t_msgs: "messages", a_msgs: "messages",
  };
  const set = () => {
    const tab = document.querySelector('#tabbar .tab[aria-selected="true"]');
    const area = tab ? AREA[tab.dataset.tab] : undefined;
    if (area) document.body.dataset.v16Area = area;
    else delete document.body.dataset.v16Area;
  };
  const start = () => {
    set();
    const bar = document.getElementById("tabbar");
    if (bar) new MutationObserver(set).observe(bar, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
    window.addEventListener("hashchange", set);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
