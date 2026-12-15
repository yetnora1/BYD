"""Record real footage of the live BYD Showroom for the marketing video.

Each clip is captured with Chrome's screencast (JPEG frames with timestamps) and rebuilt into a
constant-30fps H.264 file with ffmpeg, so motion keeps its real timing. A drawn cursor shows every
move and click. Order requests are intercepted, so recording never sends a real order email.

  python video/record.py            # all clips
  python video/record.py cabin      # one clip
"""
import shutil, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "https://yetnora1.github.io/BYD/"
OUT = Path(__file__).resolve().parent / "public" / "clips"
TMP = Path(tempfile.gettempdir()) / "byd-video-frames"
GPU = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]

CURSOR = """
(() => {
  const make = () => {
    if (document.getElementById('rec-cursor')) return;
    const c = document.createElement('div');
    c.id = 'rec-cursor';
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2.5l15 8.6-6.6 1.7 3.9 6.9-2.6 1.5-3.9-6.9L5 19z" fill="#fff" stroke="#15232e" stroke-width="1.4" stroke-linejoin="round"/></svg><i></i>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.35))' });
    const ring = c.querySelector('i');
    Object.assign(ring.style, { position: 'absolute', left: '-18px', top: '-18px', width: '40px', height: '40px', borderRadius: '50%', border: '3px solid rgba(255,255,255,.9)', opacity: 0, transform: 'scale(.4)' });
    document.body.appendChild(c);
    const host = () => document.querySelector('dialog[open]') || document.body; // stay above modal dialogs
    addEventListener('mousemove', (e) => { if (c.parentNode !== host()) host().appendChild(c); c.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 3}px)`; }, true);
    addEventListener('mousedown', () => { ring.animate([{ opacity: 1, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' }); }, true);
  };
  if (document.body) make(); else addEventListener('DOMContentLoaded', make);
})();
"""


class Recorder:
    def __init__(self, page, name, size):
        self.page, self.name, self.size = page, name, size
        self.cdp = page.context.new_cdp_session(page)
        self.dir = TMP / name
        shutil.rmtree(self.dir, ignore_errors=True)
        self.dir.mkdir(parents=True)
        self.frames = []
        self.cdp.on("Page.screencastFrame", self._frame)

    def _frame(self, p):
        f = self.dir / f"{len(self.frames):05d}.jpg"
        import base64
        f.write_bytes(base64.b64decode(p["data"]))
        self.frames.append((f, p["metadata"]["timestamp"]))
        self.cdp.send("Page.screencastFrameAck", {"sessionId": p["sessionId"]})

    def __enter__(self):
        w, h = self.size
        self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 90, "maxWidth": w, "maxHeight": h, "everyNthFrame": 1})
        self.page.wait_for_timeout(300)
        return self

    def __exit__(self, *exc):
        self.page.wait_for_timeout(400)
        self.cdp.send("Page.stopScreencast")
        self.page.wait_for_timeout(200)
        lines = []
        for (f, t), nxt in zip(self.frames, self.frames[1:] + [(None, self.frames[-1][1] + 0.5)]):
            lines += [f"file '{f.as_posix()}'", f"duration {max(nxt[1] - t, 0.001):.4f}"]
        lines.append(f"file '{self.frames[-1][0].as_posix()}'")
        (self.dir / "list.txt").write_text("\n".join(lines))
        OUT.mkdir(parents=True, exist_ok=True)
        out = OUT / f"{self.name}.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(self.dir / "list.txt"),
                        "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "14",
                        "-bf", "0", "-g", "30",  # no B-frames, a keyframe each second: Remotion seeks these reliably
                        "-movflags", "+faststart", str(out)], check=True)
        span = self.frames[-1][1] - self.frames[0][1]
        print(f"{self.name}: {len(self.frames)} frames over {span:.1f}s ({len(self.frames) / max(span, 0.1):.0f} fps captured) -> {out.name}")
        shutil.rmtree(self.dir, ignore_errors=True)


# ---------- small helpers: human-paced pointer movement ----------
state = {"x": 960, "y": 540}


def glide(page, x, y, ms=700):
    x0, y0 = state["x"], state["y"]
    steps = max(8, ms // 16)
    for i in range(1, steps + 1):
        t = i / steps
        e = 1 - (1 - t) ** 3  # ease-out
        page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e)
        page.wait_for_timeout(16)
    state.update(x=x, y=y)


def center(page, selector):
    b = page.locator(selector).first.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2


def click(page, selector, ms=650, hold=0):
    x, y = center(page, selector)
    glide(page, x, y, ms)
    page.wait_for_timeout(120)
    page.mouse.down(); page.wait_for_timeout(70); page.mouse.up()
    page.wait_for_timeout(hold)


def type_into(page, selector, text):
    click(page, selector, 550, 150)
    page.keyboard.type(text, delay=55)
    page.wait_for_timeout(250)


def js_pick(page, model, paint=None):
    """Select a model (and paint) without pointer travel; used to set up a shot."""
    page.evaluate("""([m, p]) => {
      const card = [...document.querySelectorAll('.rail-car')].find(c => c.querySelector('.rail-name').textContent === m);
      card.click();
      if (p) setTimeout(() => document.querySelector(`.swatch[title="${p}"]`)?.click(), 30);
    }""", [model, paint])


def to_showroom(page):
    page.evaluate("scrollTo(0, document.querySelector('#showroom').offsetTop)")


def smooth_scroll(page, y, ms=1400):
    page.evaluate(f"scrollTo({{ top: {y}, behavior: 'smooth' }})")
    page.wait_for_timeout(ms)


# ---------- the clips ----------
def rail(page):
    with Recorder(page, "rail", (1920, 1080)):
        page.wait_for_timeout(600)
        for i in [0, 2, 4, 6, 8]:
            x, y = center(page, f".rail-car >> nth={i}")
            glide(page, x, y, 420); page.wait_for_timeout(180)
        page.evaluate("document.querySelector('.rail').scrollBy({ left: 1500, behavior: 'smooth' })"); page.wait_for_timeout(1500)
        for i in [10, 12, 13]:
            x, y = center(page, f".rail-car >> nth={i}")
            glide(page, x, y, 420); page.wait_for_timeout(200)
        page.evaluate("document.querySelector('.rail').scrollBy({ left: -1500, behavior: 'smooth' })"); page.wait_for_timeout(1300)


def paints(page):
    js_pick(page, "SEALION 7", "Obsidian Black"); page.wait_for_timeout(1200)
    page.evaluate("scrollTo(0, 0)")
    with Recorder(page, "paints", (1920, 1080)):
        page.wait_for_timeout(500)
        for p in ["Indigo Grey", "Polar White", "Atlantis Grey", "Obsidian Black"]:
            click(page, f'.swatch[title="{p}"]', 600, 1250)


def montage(page):
    shots = [("SEAL", "Ruby Red"), ("DOLPHIN SURF", "Lime Green"), ("ATTO 3 EVO", "Iris Blue"), ("SHARK", "Sunrise Orange"),
             ("Ti 7 DM-p", "Mountain Green"), ("DOLPHIN G DM-i", "Orange Sunset"), ("SEAL U DM-i", "Sky Blue"), ("SEALION 7", "Polar White")]
    to_showroom(page)
    with Recorder(page, "montage", (1920, 1080)):
        for m, p in shots:
            js_pick(page, m, p); page.wait_for_timeout(80); to_showroom(page)
            page.wait_for_timeout(1250)


def angles(page):
    js_pick(page, "SEALION 7", "Polar White"); page.wait_for_timeout(900); to_showroom(page); page.wait_for_timeout(400)
    with Recorder(page, "angles", (1920, 1080)):
        x, y = center(page, ".stage")
        glide(page, x + 260, y, 700); page.wait_for_timeout(300)
        for _ in range(4):
            page.mouse.down()
            for k in range(1, 13):
                page.mouse.move(x + 260 - k * 12, y); page.wait_for_timeout(16)
            page.mouse.up(); state.update(x=x + 116, y=y)
            glide(page, x + 260, y, 350); page.wait_for_timeout(750)
        click(page, '.angle:has-text("Side")', 600, 1100)


def prices(page):
    js_pick(page, "SEALION 7", "Atlantis Grey"); page.wait_for_timeout(900); to_showroom(page); page.wait_for_timeout(300)
    with Recorder(page, "prices", (1920, 1080)):
        for v in ["Design AWD", "Excellence AWD", "Comfort"]:
            click(page, f'.version:has-text("{v}")', 600, 1000)
        y = page.evaluate("document.querySelector('.plate').getBoundingClientRect().top + scrollY - 140")
        smooth_scroll(page, y, 1600); page.wait_for_timeout(1400)


def cabin(page):
    js_pick(page, "SEALION 7", "Polar White"); page.wait_for_timeout(800); to_showroom(page); page.wait_for_timeout(300)
    with Recorder(page, "cabin", (1920, 1080)):
        click(page, '.angle:has-text("Inside")', 650, 2600)
        x, y = center(page, ".stage")
        glide(page, x - 300, y - 120, 900); glide(page, x + 320, y + 80, 1200); glide(page, x, y, 700)
        for _ in range(6):
            page.mouse.wheel(0, 120); page.wait_for_timeout(1550)


def films(page):
    js_pick(page, "SEALION 7", "Polar White"); page.wait_for_timeout(800)
    page.evaluate("document.querySelector('.angle')?.click()")
    to_showroom(page); page.wait_for_timeout(300)
    with Recorder(page, "films", (1920, 1080)):
        y = page.evaluate("document.querySelector('.films').getBoundingClientRect().top + scrollY - 40")
        smooth_scroll(page, y, 1700); page.wait_for_timeout(1800)
        click(page, '.reel-item:has-text("Performance")', 700, 2600)
        y = page.evaluate("document.querySelector('.inside').getBoundingClientRect().top + scrollY - 20")
        smooth_scroll(page, y, 1600); page.wait_for_timeout(1500)


def amharic(page):
    js_pick(page, "SEALION 7", "Atlantis Grey"); page.wait_for_timeout(800); page.evaluate("scrollTo(0, 0)"); page.wait_for_timeout(300)
    with Recorder(page, "amharic", (1920, 1080)):
        click(page, '.lang-option[lang="am"]', 800, 1800)
        y = page.evaluate("document.querySelector('.plate').getBoundingClientRect().top + scrollY - 160")
        smooth_scroll(page, y, 1700); page.wait_for_timeout(1500)
    page.evaluate("document.querySelector('.lang-option[lang=\"en\"]').click()")


def order(page):
    js_pick(page, "SEALION 7", "Polar White"); page.wait_for_timeout(600)
    page.evaluate("[...document.querySelectorAll('.version')].find(v => v.textContent.includes('Design AWD')).click()")
    page.wait_for_timeout(600); to_showroom(page); page.wait_for_timeout(300)
    with Recorder(page, "order", (1920, 1080)):
        y = page.evaluate("document.querySelector('.order-cta').getBoundingClientRect().top + scrollY - 700")
        smooth_scroll(page, y, 900)
        click(page, ".order-cta", 700, 900)
        type_into(page, 'input[name="name"]', "Abebe Kebede")
        type_into(page, 'input[name="phone"]', "+251 91 123 4567")
        type_into(page, 'input[name="email"]', "abebe@example.com")
        type_into(page, 'input[name="city"]', "Addis Ababa, Ethiopia")
        click(page, '.chip:has-text("Telegram")', 500, 250)
        click(page, '.chip:has-text("Bank transfer")', 500, 250)
        type_into(page, 'textarea[name="notes"]', "Delivery in March, please.")
        click(page, 'input[name="consent"]', 500, 300)
        click(page, ".order-submit", 600, 2800)


def mobile(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script(CURSOR)
    for host in ["https://api.web3forms.com/**", "https://formsubmit.co/**", "https://api.emailjs.com/**"]:
        ctx.route(host, lambda r: r.fulfill(status=200, content_type="application/json", body='{"success":"true"}'))
    page = ctx.new_page()
    page.goto(URL, wait_until="networkidle"); page.wait_for_timeout(1500)
    with Recorder(page, "mobile", (780, 1688)):
        page.wait_for_timeout(700)
        smooth_scroll(page, 330, 1300)
        page.evaluate("document.querySelector('.swatch[title=\"Polar White\"]').click()"); page.wait_for_timeout(1300)
        smooth_scroll(page, 900, 1500); page.wait_for_timeout(500)
        page.evaluate("document.querySelector('.order-cta').click()"); page.wait_for_timeout(2200)
    ctx.close()


CLIPS = {"rail": rail, "paints": paints, "montage": montage, "angles": angles, "prices": prices,
         "cabin": cabin, "films": films, "amharic": amharic, "order": order}


def main(names):
    with sync_playwright() as p:
        browser = p.chromium.launch(args=GPU)
        ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        ctx.add_init_script(CURSOR)
        ok = lambda r: r.fulfill(status=200, content_type="application/json", body='{"success":"true","message":"recorded demo"}')
        for host in ["https://api.web3forms.com/**", "https://formsubmit.co/**", "https://api.emailjs.com/**"]:
            ctx.route(host, ok)  # never send a real order while recording
        page = ctx.new_page()
        page.goto(URL, wait_until="networkidle"); page.wait_for_timeout(2000)
        fps = page.evaluate("new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(n); }; requestAnimationFrame(f); })")
        print("page frame rate:", fps)
        for n in names:
            if n == "mobile":
                mobile(browser)
                continue
            page.mouse.move(state["x"], state["y"])
            CLIPS[n](page)
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1:] or [*CLIPS, "mobile"])
