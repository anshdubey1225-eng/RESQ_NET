/**
 * RESQNET — REST API Client (Fetch API + JSON)
 * Connects the existing HTML/CSS/Vanilla JS frontend to the Node.js + Express + MongoDB backend.
 */
(function (global) {
  'use strict';

  var TOKEN_KEY = 'resqnet_token';

  // Public Render Web Service URL (replace with your exact Render URL after deploying)
  var RENDER_BACKEND_URL = 'https://resqnet-backend.onrender.com/api';

  function getApiBase() {
    if (typeof global.RESQNET_API_URL === 'string' && global.RESQNET_API_URL) {
      return global.RESQNET_API_URL.replace(/\/+$/, '');
    }
    if (typeof global.location !== 'undefined') {
      var protocol = global.location.protocol;
      var port = global.location.port;
      var host = global.location.hostname;

      // Local Express server (http://localhost:5000) or Render same-origin
      if (((host === 'localhost' || host === '127.0.0.1') && port === '5000') || /\.onrender\.com$/.test(host)) {
        return '/api';
      }
      // Local static dev server (VS Code Live Server / file://)
      if (protocol === 'file:' || host === 'localhost' || host === '127.0.0.1') {
        return 'https://resqnet-backend-nbma.onrender.com/api';
      }
    }
    // Hosted frontend on Vercel -> call public Render backend
    return RENDER_BACKEND_URL;
  }

  function getToken() {
    try {
      return global.localStorage ? global.localStorage.getItem(TOKEN_KEY) : null;
    } catch (err) {
      return null;
    }
  }

  function setToken(token) {
    try {
      if (!global.localStorage) return;
      if (token) global.localStorage.setItem(TOKEN_KEY, token);
      else global.localStorage.removeItem(TOKEN_KEY);
    } catch (err) {
      // ignore storage restrictions
    }
  }

  async function request(method, endpoint, body) {
    var headers = { 'Content-Type': 'application/json' };
    var token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }

    var options = {
      method: method,
      headers: headers
    };
    if (body !== undefined && body !== null) {
      options.body = JSON.stringify(body);
    }

    var response = await fetch(getApiBase() + endpoint, options);
    var data = {};
    try {
      data = await response.json();
    } catch (err) {
      data = { ok: false, error: 'Invalid JSON response from server.' };
    }

    if (!response.ok && data.ok === undefined) {
      data.ok = false;
    }
    data.status = response.status;
    return data;
  }

  function get(endpoint) {
    return request('GET', endpoint);
  }

  function post(endpoint, body) {
    return request('POST', endpoint, body);
  }

  function patch(endpoint, body) {
    return request('PATCH', endpoint, body);
  }

  global.ResqApi = {
    getApiBase: getApiBase,
    getToken: getToken,
    setToken: setToken,
    get: get,
    post: post,
    patch: patch
  };
})(typeof window !== 'undefined' ? window : global);
