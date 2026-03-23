/** @jsxImportSource npm:hono@3/jsx */
import { Hono } from "npm:hono@3";
import { html } from "npm:hono@3/html";
import { serveStatic } from "npm:hono@3/cloudflare-workers"; // or standard adapter

const app = new Hono();

// =======================
// 1. FRONTEND UI
// =======================
app.get("/", (c) => c.html(html`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Fast Start Checker</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        body { background-color: #09090b; color: #e4e4e7; font-family: sans-serif; }
        .glass { background: #18181b; border: 1px solid #27272a; }
    </style>
</head>
<body class="flex items-center justify-center min-h-screen p-4">
    <div class="glass w-full max-w-lg p-8 rounded-2xl shadow-2xl">
        <h1 class="text-2xl font-black text-center mb-2 text-yellow-500">
            <i class="fa-solid fa-bolt"></i> Fast Start Checker
        </h1>
        <p class="text-center text-zinc-500 text-sm mb-8">Video Link ကိုထည့်ပြီး Web Optimized ဟုတ်မဟုတ် စစ်ဆေးပါ</p>

        <div class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-zinc-500 uppercase mb-2">Video URL</label>
                <input id="urlInput" type="url" placeholder="https://example.com/video.mp4" 
                    class="w-full bg-black border border-zinc-700 rounded-xl p-4 text-white outline-none focus:border-yellow-500 transition"
                >
            </div>
            
            <button id="checkBtn" onclick="checkUrl()" 
                class="w-full bg-yellow-600 hover:bg-yellow-500 text-black font-bold py-4 rounded-xl transition flex items-center justify-center gap-2">
                <i class="fa-solid fa-magnifying-glass"></i> စစ်ဆေးမည်
            </button>
        </div>

        <!-- Result Area -->
        <div id="resultArea" class="mt-8 hidden">
            <div id="resultBox" class="p-6 rounded-xl border flex items-start gap-4">
                <div id="iconBox" class="w-12 h-12 rounded-full flex items-center justify-center text-xl shrink-0"></div>
                <div>
                    <h3 id="resultTitle" class="font-bold text-lg"></h3>
                    <p id="resultDesc" class="text-sm text-gray-300 mt-1"></p>
                </div>
            </div>
        </div>
    </div>

    <script>
        async function checkUrl() {
            const url = document.getElementById('urlInput').value;
            const btn = document.getElementById('checkBtn');
            const resArea = document.getElementById('resultArea');
            
            if(!url) return alert("URL ထည့်ပါ");

            // Loading State
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Checking...';
            resArea.classList.add('hidden');

            try {
                const res = await fetch('/check', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ url })
                });
                const data = await res.json();

                // UI Update
                const box = document.getElementById('resultBox');
                const icon = document.getElementById('iconBox');
                const title = document.getElementById('resultTitle');
                const desc = document.getElementById('resultDesc');

                resArea.classList.remove('hidden');

                if (data.isFastStart) {
                    box.className = "p-6 rounded-xl border border-green-500/30 bg-green-900/10 flex items-start gap-4";
                    icon.className = "w-12 h-12 rounded-full bg-green-500 text-black flex items-center justify-center text-2xl shrink-0";
                    icon.innerHTML = '<i class="fa-solid fa-check"></i>';
                    title.className = "font-bold text-lg text-green-500";
                    title.innerText = "Fast Start (Web Optimized)";
                    desc.innerText = "ဒီဖိုင်က Online မှာ Play နှိပ်လိုက်တာနဲ့ ချက်ချင်းလာမယ့် ဖိုင်အမျိုးအစား ဖြစ်ပါတယ်။ (moov atom is at the beginning)";
                } else {
                    box.className = "p-6 rounded-xl border border-red-500/30 bg-red-900/10 flex items-start gap-4";
                    icon.className = "w-12 h-12 rounded-full bg-red-500 text-white flex items-center justify-center text-2xl shrink-0";
                    icon.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                    title.className = "font-bold text-lg text-red-500";
                    title.innerText = "Not Optimized";
                    desc.innerText = "ဒီဖိုင်က Fast Start မပါပါဘူး။ ဒေါင်းလုဒ်အကုန်ပြီးမှ ကြည့်လို့ရမယ့် ဖိုင်ဖြစ်နေပါတယ်။ (mdat found before moov)";
                }

                if(data.error) {
                     box.className = "p-6 rounded-xl border border-orange-500/30 bg-orange-900/10 flex items-start gap-4";
                     icon.className = "w-12 h-12 rounded-full bg-orange-500 text-white flex items-center justify-center text-2xl shrink-0";
                     icon.innerHTML = '<i class="fa-solid fa-exclamation"></i>';
                     title.className = "font-bold text-lg text-orange-500";
                     title.innerText = "Error Checking";
                     desc.innerText = data.error;
                }

            } catch (e) {
                alert("Error: " + e.message);
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i> စစ်ဆေးမည်';
            }
        }
    </script>
</body>
</html>
`));

// =======================
// 2. BACKEND LOGIC
// =======================
app.post("/check", async (c) => {
    const { url } = await c.req.json();
    
    try {
        // Fetch first 50KB to check atoms
        const response = await fetch(url, {
            headers: { "Range": "bytes=0-50000" } 
        });

        if (!response.ok) return c.json({ isFastStart: false, error: "Link ပျက်နေပါသည် (သို့) Range Request မရပါ" });

        const buffer = await response.arrayBuffer();
        const view = new DataView(buffer);
        let offset = 0;
        let foundMoov = false;
        let foundMdat = false;

        // Atom Parser Loop
        while (offset + 8 < view.byteLength) {
            const size = view.getUint32(offset);
            const type = new TextDecoder().decode(buffer.slice(offset + 4, offset + 8));

            if (type === "moov") {
                foundMoov = true;
                break; // moov အရင်တွေ့ရင် Fast Start ဟုတ်တယ်
            }
            if (type === "mdat") {
                foundMdat = true;
                break; // mdat အရင်တွေ့ရင် Fast Start မဟုတ်ဘူး
            }

            if (size < 8) {
                 // 64-bit size or error, just move forward a bit to avoid infinite loop
                 offset += 4; 
            } else {
                 offset += size;
            }
        }

        if (foundMoov) {
            return c.json({ isFastStart: true });
        } else if (foundMdat) {
            return c.json({ isFastStart: false });
        } else {
            return c.json({ isFastStart: false, error: "Header ထဲမှာ moov/mdat ရှာမတွေ့ပါ (File format မှားနိုင်သည်)" });
        }

    } catch (e: any) {
        return c.json({ isFastStart: false, error: e.message });
    }
});

Deno.serve(app.fetch);
