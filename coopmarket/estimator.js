/* The estimator's arithmetic. Mirrors src/coopmarket/predict.py (a test compares them). */
(function (root) {
  "use strict";

  /* Student-t CDF for even degrees of freedom (2, 4, 8 ...), or the normal when nu is null. */
  function cdf(t, nu) {
    if (!nu) {
      var x = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * x);
      var erf = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-x * x);
      return t < 0 ? (1 - erf) / 2 : (1 + erf) / 2;
    }
    var base = 1 + (t * t) / nu, term = 1, sum = 1;
    for (var j = 1; j < nu / 2; j++) {
      term *= (2 * j - 1) / (2 * j) / base;
      sum += term;
    }
    return 0.5 + (t / (2 * Math.sqrt(nu + t * t))) * sum;
  }

  function meanDraws(post, choice) {
    var n = post.sigma.length, country = choice.country, family = choice.family;
    var cell = family + " | " + country;
    function fresh(tauKey, zKey) {
      return post.z[zKey].map(function (z, i) { return z * post.tau[tauKey][i]; });
    }
    function pooled(group, name, tauKey, zKey) {
      return post[group][name] || fresh(tauKey, zKey);
    }
    function fixed(group, name) {
      return post[group][name] || new Array(n).fill(0);
    }
    var role = pooled("family", family, "family", "family");
    var inCountry = pooled("family_country", cell, "family_country", "family_country");
    var parts = {
      start: post.intercept,
      country: fixed("country", country),
      role: role.map(function (v, i) { return v + inCountry[i]; }),
      city: pooled("city_group", choice.city, "city_group", "city_group"),
      term: fixed("term", choice.term),
      level: fixed("level", choice.level),
      company: (choice.company && post.company[choice.company]) || fresh("company_key", "company")
    };
    var mu = new Array(n).fill(0);
    Object.keys(parts).forEach(function (key) {
      for (var i = 0; i < n; i++) mu[i] += parts[key][i];
    });
    return { mu: mu, parts: parts };
  }

  function quantile(p, mu, sigma, nu) {
    var smax = Math.max.apply(null, sigma);
    var lo = Math.min.apply(null, mu) - 40 * smax, hi = Math.max.apply(null, mu) + 40 * smax;
    for (var step = 0; step < 40; step++) {
      var mid = (lo + hi) / 2, total = 0;
      for (var i = 0; i < mu.length; i++) total += cdf((mid - mu[i]) / sigma[i], nu);
      if (total / mu.length < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function estimate(post, choice, usdcad) {
    var m = meanDraws(post, choice);
    var k = choice.country === "United States" ? usdcad : 1;
    function local(p) { return Math.exp(quantile(p, m.mu, post.sigma, post.nu)) / k; }
    var ranges = {};
    [0.5, 0.8, 0.9].forEach(function (lv) {
      ranges[String(lv)] = [local((1 - lv) / 2), local((1 + lv) / 2)];
    });
    return { median: local(0.5), ranges: ranges, parts: m.parts };
  }

  var api = { cdf: cdf, meanDraws: meanDraws, quantile: quantile, estimate: estimate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Estimator = api;
})(this);
