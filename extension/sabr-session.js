(() => {
  const key = Symbol.for("youtube-media-saver.sabr-session");
  if (window[key]) return;

  const requests = new Map();
  Object.defineProperty(window, key, { value: (id) => requests.get(id) });

  function capture(rawUrl, body) {
    let url;
    try { url = new URL(rawUrl); }
    catch { return; }
    const id = url.searchParams.get("id");
    if (url.protocol !== "https:" || !url.hostname.endsWith(".googlevideo.com") ||
        url.pathname !== "/videoplayback" || url.searchParams.get("sabr") !== "1" || !id || !body) return;

    function save(buffer) {
      if (!buffer.byteLength || buffer.byteLength > 65536) return;
      const bytes = new Uint8Array(buffer);
      let encoded = "";
      for (let offset = 0; offset < bytes.length; offset += 4096) {
        encoded += String.fromCharCode(...bytes.subarray(offset, offset + 4096));
      }
      requests.delete(id);
      requests.set(id, { endpoint: url.href, body: btoa(encoded) });
      if (requests.size > 4) requests.delete(requests.keys().next().value);
    }

    if (ArrayBuffer.isView(body)) save(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
    else if (body instanceof ArrayBuffer) save(body);
    else if (body instanceof Blob && body.size <= 65536) void body.arrayBuffer().then(save).catch(() => {});
    else if (body instanceof Request) void body.arrayBuffer().then(save).catch(() => {});
  }

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      const method = init?.method ?? (input instanceof Request ? input.method : "GET");
      if (String(method).toUpperCase() === "POST") {
        const url = input instanceof Request ? input.url : input;
        const target = new URL(url, location.href);
        if (target.searchParams.get("sabr") === "1" && target.hostname.endsWith(".googlevideo.com")) {
          capture(target.href, init?.body ?? (input instanceof Request ? input.clone() : null));
        }
      }
    } catch {}
    return originalFetch.apply(this, arguments);
  };

  const xhrUrls = new WeakMap();
  const xhrOpen = XMLHttpRequest.prototype.open;
  const xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    xhrUrls.delete(this);
    if (typeof method === "string" && method.toUpperCase() === "POST") xhrUrls.set(this, url);
    return xhrOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    try { if (xhrUrls.has(this)) capture(xhrUrls.get(this), body); }
    catch {}
    return xhrSend.apply(this, arguments);
  };
})();
