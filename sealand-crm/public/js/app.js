// Small enhancements; every page still works without JavaScript.
(function () {
  "use strict";

  // Ask before destructive actions.
  document.addEventListener("submit", function (e) {
    var form = e.target;
    var message = form.getAttribute("data-confirm");
    if (message && !window.confirm(message)) e.preventDefault();
  });

  // Dropdowns that apply as soon as you pick (stage moves, filters).
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el.matches("select[data-autosubmit]") && el.form) {
      if (typeof el.form.requestSubmit === "function") el.form.requestSubmit();
      else el.form.submit();
    }
    if (el.matches("select[data-toggle-custom]")) {
      var dates = el.form && el.form.querySelector(".custom-dates");
      if (dates) dates.hidden = el.value !== "custom";
    }
  });

  // Close open menus when clicking elsewhere.
  document.addEventListener("click", function (e) {
    document.querySelectorAll("details.quick-add[open], details.task-menu[open]").forEach(function (d) {
      if (!d.contains(e.target)) d.removeAttribute("open");
    });
  });

  // QuickBooks CSV upload: read the chosen file in the browser and send its
  // text with the form, so the server needs no file-upload handling.
  document.querySelectorAll("form[data-csv-form]").forEach(function (form) {
    var input = form.querySelector("[data-csv-file]");
    var target = form.querySelector('textarea[name="csvText"]');
    var ready = false;
    function load(then) {
      var file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 9 * 1024 * 1024) {
        window.alert("That file is larger than 9 MB. Export a shorter date range from QuickBooks and import it in parts.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        target.value = String(reader.result || "");
        ready = true;
        if (then) then();
      };
      reader.readAsText(file);
    }
    input.addEventListener("change", function () {
      ready = false;
      load();
    });
    form.addEventListener("submit", function (e) {
      if (ready) return;
      e.preventDefault();
      load(function () {
        form.submit();
      });
    });
  });

  // Copy a list (recovery codes) and print buttons.
  document.addEventListener("click", function (e) {
    var copy = e.target.closest && e.target.closest("[data-copy]");
    if (copy) {
      var source = document.querySelector(copy.getAttribute("data-copy"));
      var text = source ? Array.prototype.map.call(source.querySelectorAll("li"), function (li) { return li.textContent.trim(); }).join("\n") : "";
      if (navigator.clipboard && text) {
        navigator.clipboard.writeText(text).then(function () {
          copy.textContent = "Copied";
        }, function () {
          copy.textContent = "Select and copy the codes by hand";
        });
      }
    }
    if (e.target.closest && e.target.closest("[data-print]")) window.print();
  });

  // Chart tooltips: values lead, labels follow; built with textContent.
  var tip = document.getElementById("viz-tip");
  if (!tip) return;
  function show(el) {
    var data;
    try {
      data = JSON.parse(el.getAttribute("data-tip"));
    } catch (err) {
      return;
    }
    tip.replaceChildren();
    var title = document.createElement("div");
    title.className = "tip-title";
    title.textContent = data.title;
    tip.appendChild(title);
    (data.rows || []).forEach(function (r) {
      var row = document.createElement("div");
      row.className = "tip-row";
      var key = document.createElement("span");
      key.className = "tip-key";
      if (r.color) key.style.background = r.color;
      var value = document.createElement("span");
      value.className = "tip-value";
      value.textContent = r.value;
      var label = document.createElement("span");
      label.className = "tip-label";
      label.textContent = r.label;
      row.append(key, value, label);
      tip.appendChild(row);
    });
    tip.hidden = false;
    var box = el.getBoundingClientRect();
    var w = tip.offsetWidth;
    var h = tip.offsetHeight;
    var x = Math.min(window.innerWidth - w - 8, Math.max(8, box.left + box.width / 2 - w / 2));
    var y = box.top - h - 8;
    if (y < 8) y = box.bottom + 8;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  function hide() {
    tip.hidden = true;
  }
  document.querySelectorAll("[data-tip]").forEach(function (el) {
    el.addEventListener("pointerenter", function () {
      show(el);
    });
    el.addEventListener("pointerleave", hide);
    el.addEventListener("focus", function () {
      show(el);
    });
    el.addEventListener("blur", hide);
  });
  window.addEventListener("scroll", hide, { passive: true });
})();
