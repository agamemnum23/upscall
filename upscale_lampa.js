// Upscale / Anti-haze для Lampa - бокова панель з повзунками у вбудованому плеєрі
// Кнопка "Картинка" на панелі плеєра, або клавіша U на клавіатурі.
(function () {
    'use strict';
    if (window.upx_plugin) return;
    window.upx_plugin = true;

    var ITEMS = [
        { k: 'preset',   name: 'Пресет',                   type: 'choice' },
        { k: 'clarity',  name: 'Чіткість / проти туману',  min: 0,   max: 100, step: 5 },
        { k: 'sharp',    name: 'Різкість',                 min: 0,   max: 100, step: 5 },
        { k: 'contrast', name: 'Контраст',                 min: -50, max: 50,  step: 2 },
        { k: 'bright',   name: 'Яскравість (тіні)',        min: -50, max: 50,  step: 2 },
        { k: 'sat',      name: 'Насиченість',              min: -50, max: 50,  step: 2 },
        { k: 'reset',    name: 'Скинути',                  type: 'action' }
    ];

    var PRESETS = [
        { name: 'Вимкнено',               clarity: 0,  sharp: 0,  contrast: 0,  bright: 0,  sat: 0 },
        { name: 'Динамічний',  clarity: 55, sharp: 35, contrast: 12, bright: 4,  sat: 8 },
        { name: 'Кіно',                   clarity: 25, sharp: 20, contrast: 4,  bright: 0,  sat: 4 },
        { name: 'М\'який',                clarity: 15, sharp: 10, contrast: 0,  bright: 0,  sat: 0 }
    ];

    var cfg = { preset: 0, clarity: 0, sharp: 0, contrast: 0, bright: 0, sat: 0 };
    try {
        var saved = Lampa.Storage.get('upx_cfg', '{}');
        if (typeof saved === 'string') saved = JSON.parse(saved);
        for (var s in saved) cfg[s] = saved[s];
    } catch (e) {}

    var index = 0, opened = false, $panel = null;

    /* ---------- фільтр ---------- */
    function ensureSvg() {
        if (document.getElementById('upx_svg')) return;
        var d = document.createElement('div');
        d.id = 'upx_svg';
        d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        d.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><filter id="upx_f" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"></filter></svg>';
        document.body.appendChild(d);
    }

    function getVideo() {
        return document.querySelector('.player-video__display video') || document.querySelector('video');
    }

    function unsharp(inName, outName, radius, amount) {
        return '<feGaussianBlur in="' + inName + '" stdDeviation="' + radius + '" result="' + outName + 'b"/>' +
               '<feComposite in="' + inName + '" in2="' + outName + 'b" operator="arithmetic" k1="0" k2="' + (1 + amount).toFixed(2) +
               '" k3="' + (-amount).toFixed(2) + '" k4="0" result="' + outName + '"/>';
    }

    function apply() {
        var v = getVideo();
        if (!v) return;
        ensureSvg();
        var f = document.getElementById('upx_f');
        var xml = '', last = 'SourceGraphic';
        if (cfg.clarity > 0) { xml += unsharp(last, 'c1', 10, cfg.clarity / 100 * 1.2); last = 'c1'; }
        if (cfg.sharp > 0)   { xml += unsharp(last, 'c2', 0.7, cfg.sharp / 100 * 1.8); last = 'c2'; }
        // innerHTML для SVG-вузлів: через тимчасовий svg
        var tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        tmp.innerHTML = xml;
        while (f.firstChild) f.removeChild(f.firstChild);
        while (tmp.firstChild) f.appendChild(tmp.firstChild);

        var parts = [];
        if (xml) parts.push('url(#upx_f)');
        if (cfg.contrast) parts.push('contrast(' + (1 + cfg.contrast / 100).toFixed(2) + ')');
        if (cfg.bright)   parts.push('brightness(' + (1 + cfg.bright / 150).toFixed(2) + ')');
        if (cfg.sat)      parts.push('saturate(' + (1 + cfg.sat / 100).toFixed(2) + ')');
        v.style.filter = parts.join(' ');
        v.style.imageRendering = 'auto';
        try { Lampa.Storage.set('upx_cfg', JSON.stringify(cfg)); } catch (e) {}
    }

    /* ---------- панель ---------- */
    function css() {
        if (document.getElementById('upx_css')) return;
        var st = document.createElement('style');
        st.id = 'upx_css';
        st.textContent =
            '.upx-panel{position:fixed;top:0;right:0;bottom:0;width:26em;z-index:9999;background:rgba(15,15,15,.88);padding:2em 1.6em;box-sizing:border-box;color:#fff;font-size:1em}' +
            '.upx-title{font-size:1.5em;margin-bottom:.3em}.upx-hint{opacity:.5;font-size:.8em;margin-bottom:1.4em}' +
            '.upx-row{padding:.6em .8em;margin-bottom:.5em;border-radius:.5em;border:2px solid transparent}' +
            '.upx-row.focus{background:rgba(255,255,255,.12);border-color:#4ab0ff}' +
            '.upx-head{display:flex;justify-content:space-between;margin-bottom:.45em}.upx-val{color:#4ab0ff}' +
            '.upx-bar{height:.4em;background:#555;border-radius:.2em;position:relative}' +
            '.upx-btn{position:relative;top:-7em;flex:none;width:auto;min-width:0;overflow:visible;white-space:nowrap;margin-right:.6em;padding:.5em 1.1em;text-align:center;font-weight:bold;border-radius:2em;background:rgba(0,0,0,.45);color:#fff}' +
            '.upx-btn.focus{background:#fff;color:#000}' +
            '.upx-reset{text-align:center;font-size:1.1em;color:#ff7a7a}' +
            '.upx-fill{position:absolute;left:0;top:0;bottom:0;background:#4ab0ff;border-radius:.2em}';
        document.head.appendChild(st);
    }

    function render() {
        if (!$panel) return;
        var h = '<div class="upx-title">Апскейл / картинка</div><div class="upx-hint">↑↓ вибір &nbsp; ←→ зміна &nbsp; OK на «Скинути» - скидання &nbsp; Назад закрити</div>';
        ITEMS.forEach(function (it, i) {
            var foc = i === index ? ' focus' : '';
            if (it.type === 'action') {
                h += '<div class="upx-row upx-reset' + foc + '">↺ ' + it.name + '</div>';
            } else if (it.type === 'choice') {
                h += '<div class="upx-row' + foc + '"><div class="upx-head"><span>' + it.name + '</span></div><div class="upx-val">◀ ' + PRESETS[cfg.preset].name + ' ▶</div></div>';
            } else {
                var frac = (cfg[it.k] - it.min) / (it.max - it.min) * 100;
                h += '<div class="upx-row' + foc + '"><div class="upx-head"><span>' + it.name + '</span><span class="upx-val">' + cfg[it.k] +
                     '</span></div><div class="upx-bar"><div class="upx-fill" style="width:' + frac + '%"></div></div></div>';
            }
        });
        $panel.innerHTML = h;
    }

    function change(dir) {
        var it = ITEMS[index];
        if (it.type === 'action') {
            reset();
            return;
        }
        if (it.type === 'choice') {
            cfg.preset = (cfg.preset + dir + PRESETS.length) % PRESETS.length;
            var p = PRESETS[cfg.preset];
            ['clarity', 'sharp', 'contrast', 'bright', 'sat'].forEach(function (k) { cfg[k] = p[k]; });
        } else {
            cfg[it.k] = Math.max(it.min, Math.min(it.max, cfg[it.k] + dir * it.step));
        }
        apply(); render();
    }

    function reset() {
        cfg = { preset: 0, clarity: 0, sharp: 0, contrast: 0, bright: 0, sat: 0 };
        apply(); render();
    }

    function open() {
        if (opened) return;
        css();
        $panel = document.createElement('div');
        $panel.className = 'upx-panel';
        document.body.appendChild($panel);
        opened = true;
        render();
        Lampa.Controller.toggle('upx');
    }

    function close() {
        if (!opened) return;
        opened = false;
        if ($panel && $panel.parentNode) $panel.parentNode.removeChild($panel);
        $panel = null;
        try { Lampa.Controller.toggle('player'); } catch (e) {}
    }

    function start() {
        Lampa.Controller.add('upx', {
            toggle: function () {},
            up:    function () { index = (index - 1 + ITEMS.length) % ITEMS.length; render(); },
            down:  function () { index = (index + 1) % ITEMS.length; render(); },
            left:  function () { change(-1); },
            right: function () { change(1); },
            enter: function () { if (ITEMS[index].type === 'action') reset(); },
            back:  close
        });

        function addButton() {
            apply();
            try {
                var panel = (Lampa.PlayerPanel && Lampa.PlayerPanel.render) ? Lampa.PlayerPanel.render() : $('.player-panel');
                if (panel.find('.upx-btn').length) return;
                var btn = $('<div class="upx-btn button selector"><span>U</span></div>');
                btn.on('hover:enter', open);
                css();
                var right = panel.find('.player-panel__right');
                if (right.length) right.prepend(btn); else panel.append(btn);
            } catch (e) {}
        }

        Lampa.Player.listener.follow('ready', function () { setTimeout(addButton, 300); });
        Lampa.Player.listener.follow('destroy', function () { opened = false; if ($panel && $panel.parentNode) $panel.parentNode.removeChild($panel); $panel = null; });

        // клавіатура ПК: U
        window.addEventListener('keydown', function (e) {
            if (e.keyCode === 85 && getVideo() && !opened) open();
        });
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
