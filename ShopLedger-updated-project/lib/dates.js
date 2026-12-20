// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts stored DD/MM/YYYY dates and date-picker YYYY-MM-DD values, returning a sortable key.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var year;
  var month;
  var day;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    var iso = s.split('-');
    year = Number(iso[0]);
    month = Number(iso[1]);
    day = Number(iso[2]);
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    var indian = s.split('/');
    day = Number(indian[0]);
    month = Number(indian[1]);
    year = Number(indian[2]);
  } else {
    return '';
  }

  if (year < 1 || month < 1 || month > 12) return '';
  var leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  var daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > daysInMonth[month - 1]) return '';

  return String(year) + '-' + pad2(month) + '-' + pad2(day);
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('-');
  if (parts.length !== 3) return 'FY21-22';
  var year = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
