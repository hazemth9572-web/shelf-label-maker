/* Bridge between the page and the Android app shell.
   On the web (no AndroidApp object) this file does nothing. */
(function () {
  var native = window.AndroidApp;
  if (!native) return;

  // 1. Printing: a WebView ignores window.print(), so hand it to the app,
  //    which opens the normal Android print dialog (and can save as PDF).
  window.print = function () {
    try { native.printPage(); } catch (e) {}
  };

  // 2. Excel template download: a WebView cannot download blob: URLs,
  //    so build the file in memory and let the app write it to Downloads.
  function hookXlsx() {
    if (typeof XLSX === 'undefined' || XLSX.__bridgeHooked) return;
    XLSX.__bridgeHooked = true;
    var originalWriteFile = XLSX.writeFile;
    XLSX.writeFile = function (workbook, filename, opts) {
      try {
        var base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
        native.saveBase64File(String(filename || 'template.xlsx'), base64);
      } catch (e) {
        if (originalWriteFile) originalWriteFile.apply(XLSX, arguments);
      }
    };
  }
  hookXlsx();
  document.addEventListener('DOMContentLoaded', hookXlsx);

  // 3. Any other blob/anchor download in the page also goes through the app.
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('blob:') !== 0 && href.indexOf('data:') !== 0) return;
    ev.preventDefault();
    fetch(href).then(function (r) { return r.blob(); }).then(function (blob) {
      var reader = new FileReader();
      reader.onload = function () {
        var dataUrl = String(reader.result || '');
        var base64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
        native.saveBase64File(a.getAttribute('download') || 'file', base64);
      };
      reader.readAsDataURL(blob);
    }).catch(function () {});
  }, true);
})();
