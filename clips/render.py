"""InternSync 9s vertical explainer clips (1080x1920, 30fps), flat motion-graphics style.
Usage: python3 render.py <clip|all> [--stills]
"""
import math, subprocess, sys, os, random
import cairocffi as cairo

W, H, FPS, DUR = 1080, 1920, 30, 9.0
NAVY = (0.102, 0.102, 0.18); NAVY2 = (0.14, 0.14, 0.235); LIME = (0.773, 0.973, 0.165)
BLUE = (0.263, 0.38, 0.933); CREAM = (0.961, 0.941, 0.91); WHITE = (1, 1, 1)
GREY = (0.33, 0.33, 0.43); RED = (1.0, 0.42, 0.42); GREEN = (0.2, 0.78, 0.4)
FONT = "Inter Display"
LOGO = cairo.ImageSurface.create_from_png(os.path.join(os.path.dirname(__file__), "logo_lime.png"))

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def prog(t, a, b): return clamp((t - a) / (b - a)) if b > a else float(t >= a)
def ease_out(x): return 1 - (1 - x) ** 3
def ease_in_out(x): return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def back(x, s=1.7):
    x -= 1; return 1 + (s + 1) * x ** 3 + s * x ** 2

def rrect(c, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    c.new_sub_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2); c.close_path()

def font(c, size, bold=True):
    c.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)

def text_w(c, s): return c.text_extents(s)[4]

def center_text(c, s, y, size, col, bold=True, alpha=1.0, x=W / 2):
    font(c, size, bold); c.set_source_rgba(*col, alpha); c.move_to(x - text_w(c, s) / 2, y); c.show_text(s)

def bg(c, t):
    c.set_source_rgb(*NAVY); c.paint()
    g = cairo.RadialGradient(W / 2, H * .55, 50, W / 2, H * .55, H * .75)
    g.add_color_stop_rgba(0, *NAVY2, 1); g.add_color_stop_rgba(1, *NAVY, 0)
    c.set_source(g); c.paint()

def typed(c, lines, t, t0, cps=26, size=112, y0=330, col=LIME, out=None):
    """Typewriter headline with white cursor dot (like the reference reel). out=(start,end) fades/slides it away."""
    total = sum(len(l) for l in lines)
    n = int(max(0, (t - t0) * cps))
    a, dy = 1.0, 0
    if out:
        p = ease_in_out(prog(t, *out)); a = 1 - p; dy = -60 * p
    if a <= 0: return
    font(c, size); lh = size * 1.12; shown = n
    for i, l in enumerate(lines):
        s = l[:max(0, shown)]; shown -= len(l)
        y = y0 + i * lh + dy
        x = W / 2 - text_w(c, l) / 2
        c.set_source_rgba(*col, a); c.move_to(x, y); c.show_text(s)
        if 0 <= n - sum(len(q) for q in lines[:i]) <= len(l) and n < total + 8:
            cx = x + text_w(c, s) + size * .22
            blink = 1 if (n < total or int(t * 3) % 2 == 0) else 0
            c.set_source_rgba(*WHITE, a * blink); c.arc(cx, y - size * .32, size * .12, 0, 2 * math.pi); c.fill()
            break

def pop_lines(c, lines, t, t0, size=104, y0=330, col=WHITE, accent=None, out=None):
    """Lines that pop in one by one with an overshoot. accent = index of line drawn in lime."""
    a_out = 1.0
    if out: a_out = 1 - ease_in_out(prog(t, *out))
    if a_out <= 0: return
    for i, l in enumerate(lines):
        p = prog(t, t0 + i * .22, t0 + i * .22 + .45)
        if p <= 0: continue
        s = .6 + .4 * back(p)
        c.save(); y = y0 + i * size * 1.14
        c.translate(W / 2, y - size * .35); c.scale(s, s); c.translate(-W / 2, -(y - size * .35))
        center_text(c, l, y, size, LIME if accent == i else col, alpha=clamp(p * 1.6) * a_out)
        c.restore()

def phone(c, cx, cy, w, alpha=1.0):
    h = w * 2.05
    c.save(); c.translate(cx - w / 2, cy - h / 2)
    c.set_source_rgba(0, 0, 0, .35 * alpha); rrect(c, 10, 24, w, h, w * .14); c.fill()
    c.set_source_rgba(0.06, 0.06, 0.1, alpha); rrect(c, 0, 0, w, h, w * .14); c.fill()
    c.set_source_rgba(*CREAM, alpha); rrect(c, w * .045, w * .045, w * .91, h - w * .09, w * .11); c.fill()
    c.set_source_rgba(0.06, 0.06, 0.1, alpha); rrect(c, w * .36, w * .07, w * .28, w * .07, w * .035); c.fill()
    c.restore()
    return (cx - w / 2 + w * .045, cy - h / 2 + w * .045, w * .91, h - w * .09)

def opp_card(c, x, y, w, title, sub, tags, alpha=1.0, rot=0.0, img=BLUE, buttons=True):
    h = w * 1.18
    c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(rot); c.translate(-w / 2, -h / 2)
    c.set_source_rgba(0, 0, 0, .18 * alpha); rrect(c, 6, 16, w, h, 34); c.fill()
    c.set_source_rgba(*WHITE, alpha); rrect(c, 0, 0, w, h, 34); c.fill()
    c.save(); rrect(c, 0, 0, w, h, 34); c.clip()
    g = cairo.LinearGradient(0, 0, w, w * .5); g.add_color_stop_rgba(0, *img, alpha); g.add_color_stop_rgba(1, *NAVY, alpha)
    c.set_source(g); c.rectangle(0, 0, w, w * .46); c.fill()
    c.set_source_rgba(*LIME, .9 * alpha); c.arc(w * .78, w * .16, w * .08, 0, 2 * math.pi); c.fill()
    c.set_source_rgba(1, 1, 1, .25 * alpha); c.move_to(0, w * .46); c.line_to(w * .35, w * .26); c.line_to(w * .6, w * .4); c.line_to(w * .8, w * .3); c.line_to(w, w * .46); c.fill()
    c.restore()
    font(c, w * .075); c.set_source_rgba(*NAVY, alpha); c.move_to(w * .07, w * .58); c.show_text(title)
    font(c, w * .05, False); c.set_source_rgba(*GREY, alpha); c.move_to(w * .07, w * .66); c.show_text(sub)
    tx = w * .07
    for tg in tags:
        font(c, w * .04); tw = text_w(c, tg) + w * .06
        c.set_source_rgba(0.93, 0.94, 0.97, alpha); rrect(c, tx, w * .71, tw, w * .075, w * .037); c.fill()
        c.set_source_rgba(*NAVY, alpha); c.move_to(tx + w * .03, w * .762); c.show_text(tg); tx += tw + w * .025
    if buttons:
        for i, (col, sym) in enumerate([(RED, "x"), (NAVY, "+"), (GREEN, "s")]):
            bx = w * (.25 + .25 * i); by = w * 1.0; r = w * .075
            c.set_source_rgba(*col, alpha); c.arc(bx, by, r, 0, 2 * math.pi); c.fill()
            c.set_source_rgba(*WHITE, alpha); c.set_line_width(w * .014); c.set_line_cap(cairo.LINE_CAP_ROUND)
            if sym == "x":
                d = r * .38; c.move_to(bx - d, by - d); c.line_to(bx + d, by + d); c.move_to(bx + d, by - d); c.line_to(bx - d, by + d); c.stroke()
            elif sym == "+":
                d = r * .42; c.move_to(bx - d, by); c.line_to(bx + d, by); c.move_to(bx, by - d); c.line_to(bx, by + d); c.stroke()
            else:
                d = r * .35; c.move_to(bx - d * .8, by - d); c.line_to(bx + d * .8, by - d); c.line_to(bx + d * .8, by + d); c.line_to(bx, by + d * .45); c.line_to(bx - d * .8, by + d); c.close_path(); c.fill()
    c.restore()

def end_card(c, t, t0, line2="Free on iPhone and Android"):
    p = ease_out(prog(t, t0, t0 + .6))
    if p <= 0: return
    c.set_source_rgba(*NAVY, p); c.paint()
    s = .7 + .3 * back(prog(t, t0, t0 + .55))
    lw = 150; lh = lw * LOGO.get_height() / LOGO.get_width()
    c.save(); c.translate(W / 2, 700); c.scale(s, s)
    c.scale(lw / LOGO.get_width(), lw / LOGO.get_width()); c.set_source_surface(LOGO, -LOGO.get_width() / 2, -LOGO.get_height() / 2); c.paint_with_alpha(p); c.restore()
    q = ease_out(prog(t, t0 + .25, t0 + .8))
    center_text(c, "InternSync", 1000 + 30 * (1 - q), 128, WHITE, alpha=q)
    q2 = ease_out(prog(t, t0 + .45, t0 + 1.0))
    center_text(c, line2, 1090 + 30 * (1 - q2), 52, CREAM, bold=False, alpha=q2 * .85)
    q3 = back(prog(t, t0 + .7, t0 + 1.2))
    if q3 > 0:
        font(c, 56); s3 = "internsync.net"; tw = text_w(c, s3) + 110
        c.save(); c.translate(W / 2, 1230); c.scale(q3, q3)
        c.set_source_rgb(*LIME); rrect(c, -tw / 2, -58, tw, 116, 58); c.fill()
        c.set_source_rgb(*NAVY); c.move_to(-text_w(c, s3) / 2, 20); c.show_text(s3); c.restore()

# ---------------- CLIP 1: deadlines ----------------
def clip_deadlines(c, t):
    bg(c, t)
    typed(c, ["When are summer", "internship deadlines?"], t, .2, size=96, y0=330, out=(3.6, 4.0))
    pop_lines(c, ["Many close", "this winter."], t, 4.0, size=118, y0=330, accent=1, out=(6.6, 6.9))
    # calendar
    cin = ease_out(prog(t, .5, 1.2)); cx, cy, cw = W / 2, 1060, 560
    if cin > 0:
        c.save(); c.translate(0, 120 * (1 - cin))
        x0, y0 = cx - cw / 2, cy - cw * .5
        c.set_source_rgba(0, 0, 0, .3 * cin); rrect(c, x0 + 12, y0 + 30, cw, cw * 1.05, 44); c.fill()
        c.set_source_rgba(*WHITE, cin); rrect(c, x0, y0, cw, cw * 1.05, 44); c.fill()
        c.save(); rrect(c, x0, y0, cw, cw * 1.05, 44); c.clip()
        c.set_source_rgba(*BLUE, cin); c.rectangle(x0, y0, cw, cw * .3); c.fill(); c.restore()
        for i in (.3, .7):
            c.set_source_rgba(*NAVY, cin); rrect(c, x0 + cw * i - 18, y0 - 40, 36, 90, 18); c.fill()
        months = ["NOV", "DEC", "JAN"]; flip = prog(t, 1.4, 3.4); idx = min(2, int(flip * 2.999))
        local = (flip * 3) % 1 if flip < 1 else 1
        m = months[idx]
        center_text(c, m, y0 + cw * .21, 92, WHITE, alpha=cin, x=cx)
        day = "15" if idx == 2 else ("1" if idx == 0 else "8")
        center_text(c, day, y0 + cw * .82, 270, NAVY, alpha=cin, x=cx)
        if idx < 2 and flip < 1 and local > .55:  # tearing page
            pp = (local - .55) / .45
            c.save(); c.translate(cx, y0 + cw * .3); c.rotate(-.5 * pp); c.translate(-cx, -(y0 + cw * .3))
            c.set_source_rgba(1, 1, 1, (1 - pp) * cin); c.rectangle(x0, y0 + cw * .3 + 300 * pp ** 2, cw, cw * .75); c.fill(); c.restore()
        # red circle drawn around date
        rc = prog(t, 3.5, 4.3)
        if rc > 0:
            c.set_source_rgba(*RED, cin); c.set_line_width(16); c.set_line_cap(cairo.LINE_CAP_ROUND)
            c.new_path(); c.arc(cx, y0 + cw * .72, 200, -math.pi / 2, -math.pi / 2 + 2 * math.pi * ease_out(rc)); c.stroke()
        # DEADLINE stamp
        st = prog(t, 4.4, 4.8)
        if st > 0:
            s = 1.6 - .6 * ease_out(st)
            c.save(); c.translate(cx + 150, y0 + cw * .98); c.rotate(-.18); c.scale(s, s)
            font(c, 58); tw = text_w(c, "DEADLINE")
            c.set_source_rgba(*RED, st); c.set_line_width(8); rrect(c, -tw / 2 - 26, -66, tw + 52, 92, 16); c.stroke()
            c.move_to(-tw / 2, 4); c.show_text("DEADLINE"); c.restore()
        c.restore()
    # phone with swipe card answers it
    ph = ease_out(prog(t, 5.0, 5.7))
    if ph > 0 and t < 7.2:
        c.set_source_rgba(*NAVY, ph * .92); c.rectangle(0, 620, W, H); c.fill()
        sx, sy, sw, sh = phone(c, W / 2, 1150 + 400 * (1 - ph), 520, ph)
        sw_p = ease_in_out(prog(t, 6.1, 6.7))
        opp_card(c, sx + 28 + 600 * sw_p, sy + 170 + 400 * (1 - ph), sw - 56, "Summer Research Intern", "Dallas, TX  ·  Due Jan 15", ["Paid", "Hybrid"], ph, rot=.35 * sw_p, img=BLUE)
        if sw_p > .2:
            font(c, 64); c.set_source_rgba(*GREEN, clamp(sw_p * 2)); s = "SAVED"; c.move_to(W / 2 - text_w(c, s) / 2, 1500); c.show_text(s)
    pop_lines(c, ["Find them before", "they close."], t, 7.0, size=96, y0=330, accent=1)
    end_card(c, t, 7.6)

# ---------------- CLIP 2: noise ----------------
NOISE = ["Excited to announce!", "Agree?", "10 lessons from my CEO", "Thrilled to share", "#grateful", "Who's hiring?", "Repost if you agree", "Humbled and honored"]
def clip_noise(c, t):
    bg(c, t)
    typed(c, ["Looking for internships", "on LinkedIn?"], t, .2, size=92, y0=300, out=(3.6, 3.9))
    pop_lines(c, ["Skip the noise."], t, 3.9, size=124, y0=330, out=(6.6, 6.9))
    pop_lines(c, ["Swipe the", "opportunities."], t, 6.9, size=110, y0=300, accent=1)
    ph = ease_out(prog(t, .3, 1.0))
    sx, sy, sw, sh = phone(c, W / 2, 1140 + 300 * (1 - ph), 540, ph)
    c.save(); rrect(c, sx, sy, sw, sh, 50); c.clip()
    clear = ease_in_out(prog(t, 3.9, 4.6))
    scroll = (t * 520) if t < 3.9 else 3.9 * 520 + (t - 3.9) * 520 * (1 - clear)
    random.seed(4)
    for i in range(26):
        py = sy + 130 + i * 250 - scroll % 250 - (int(scroll / 250) * 0)
        k = (i + int(scroll / 250)) % len(NOISE)
        fall = clear * (1.0 + (i % 3) * .3)
        yy = py + 1400 * fall ** 2; rot = (.4 if i % 2 else -.4) * fall
        if yy > sy + sh + 50 or yy < sy - 260: continue
        c.save(); c.translate(sx + sw / 2, yy + 100); c.rotate(rot); c.translate(-(sx + sw / 2), -(yy + 100))
        c.set_source_rgba(1, 1, 1, ph); rrect(c, sx + 26, yy, sw - 52, 220, 24); c.fill()
        c.set_source_rgba(.85, .86, .9, ph); c.arc(sx + 80, yy + 52, 30, 0, 2 * math.pi); c.fill()
        c.set_source_rgba(.88, .89, .92, ph); rrect(c, sx + 124, yy + 34, 180, 18, 9); c.fill(); rrect(c, sx + 124, yy + 62, 120, 14, 7); c.fill()
        font(c, 34); c.set_source_rgba(*GREY, ph); c.move_to(sx + 52, yy + 130); c.show_text(NOISE[k])
        c.set_source_rgba(.9, .91, .94, ph); rrect(c, sx + 52, yy + 158, sw - 160, 14, 7); c.fill()
        c.restore()
    c.restore()
    # floating reaction bubbles during noise
    if t < 4.2:
        random.seed(9)
        for j in range(14):
            st = random.uniform(.8, 3.6); life = prog(t, st, st + 1.4)
            if 0 < life < 1:
                bx = random.uniform(120, W - 120); by = 1650 - 700 * ease_out(life)
                a = (1 - life) * (1 - prog(t, 3.9, 4.2)); kind = j % 3
                c.set_source_rgba(*(RED if kind == 0 else BLUE if kind == 1 else LIME), a)
                c.arc(bx, by, 40, 0, 2 * math.pi); c.fill()
                c.set_source_rgba(1, 1, 1, a); font(c, 40)
                g = "+1" if kind == 2 else ("!" if kind == 1 else "<3")
                c.move_to(bx - text_w(c, g) / 2, by + 14); c.show_text(g)
    # clean card slides in, then swiped right
    ci = back(prog(t, 4.5, 5.2)); sw_p = ease_in_out(prog(t, 5.9, 6.5))
    if ci > 0:
        cx = sx + 28 + (1 - ci) * -700 + 650 * sw_p
        opp_card(c, cx, sy + 200, sw - 56, "Marketing Intern", "Frisco, TX  ·  Summer 2027", ["High school", "Paid"], 1, rot=.3 * sw_p, img=BLUE)
        ci2 = back(prog(t, 6.15, 6.65))
        if ci2 > 0:
            opp_card(c, sx + 28, sy + 200 + 60 * (1 - ci2), sw - 56, "Scholarship: STEM Leaders", "Open to grades 9 to 12", ["$2,500", "Essay"], clamp(ci2), img=(0.55, 0.3, 0.85))
    end_card(c, t, 7.6, "No feed. No followers. Free.")

# ---------------- CLIP 3: common application ----------------
FORMS = [("Why this company?", BLUE), ("Upload 3 essays", RED), ("Describe a failure", (0.55, 0.3, 0.85)), ("List 5 references", (1, .6, .2)), ("Why you? 500 words", GREEN)]
def form(c, x, y, w, h, title, col, a, rot=0, check=0.0, big=False):
    c.save(); c.translate(x, y); c.rotate(rot)
    c.set_source_rgba(0, 0, 0, .25 * a); rrect(c, -w / 2 + 8, -h / 2 + 18, w, h, 28); c.fill()
    c.set_source_rgba(1, 1, 1, a); rrect(c, -w / 2, -h / 2, w, h, 28); c.fill()
    c.set_source_rgba(*col, a); rrect(c, -w / 2, -h / 2, w, 22, 11); c.fill()
    font(c, w * (.075 if big else .085)); c.set_source_rgba(*NAVY, a)
    tw = text_w(c, title); c.move_to(-tw / 2, -h / 2 + w * .2); c.show_text(title)
    for i in range(5 if big else 4):
        yy = -h / 2 + w * .32 + i * h * .13
        c.set_source_rgba(.9, .91, .94, a); rrect(c, -w * .38, yy, w * .76, h * .07, 10); c.fill()
        if check > 0:
            k = clamp(check * 6 - i)
            if k > 0:
                c.set_source_rgba(*GREEN, a); c.set_line_width(9); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
                bx = w * .3; by = yy + h * .035
                c.move_to(bx - 16, by); c.line_to(bx - 16 + 12 * min(1, k * 2), by + 12 * min(1, k * 2))
                if k > .5: c.line_to(bx - 4 + 22 * (k - .5) * 2, by + 12 - 26 * (k - .5) * 2)
                c.stroke()
    c.restore()

def clip_commonapp(c, t):
    bg(c, t)
    typed(c, ["10 applications.", "10 different forms?"], t, .2, size=100, y0=330, out=(3.7, 4.0))
    pop_lines(c, ["Fill out one."], t, 4.0, size=124, y0=340, accent=0, out=(6.6, 6.9))
    pop_lines(c, ["Same questions", "for everyone."], t, 6.9, size=104, y0=300, accent=1)
    merge = ease_in_out(prog(t, 3.8, 4.6))
    for i, (title, col) in enumerate(FORMS):
        st = .5 + i * .45; p = back(prog(t, st, st + .5))
        if p <= 0 or merge >= 1: continue
        ang = (i - 2) * .18; ox = (i - 2) * 115; oy = abs(i - 2) * 40
        wob = math.sin(t * 3 + i) * .03
        x = W / 2 + ox * (1 - merge); y = 1100 + oy * (1 - merge) + 500 * (1 - p)
        form(c, x, y, 390, 520, title, col, clamp(p) * (1 - merge), rot=(ang + wob) * (1 - merge))
    # stress marks
    if 1.5 < t < 3.9:
        a = prog(t, 1.5, 2.0) * (1 - prog(t, 3.6, 3.9))
        c.set_source_rgba(*RED, a); c.set_line_width(12); c.set_line_cap(cairo.LINE_CAP_ROUND)
        for k, (x, y) in enumerate([(200, 760), (880, 780), (170, 1520), (900, 1500)]):
            j = math.sin(t * 18 + k) * 6
            c.move_to(x - 30, y + j); c.line_to(x + 30, y - 30 + j); c.stroke()
    one = back(prog(t, 4.5, 5.1))
    if one > 0:
        s = .5 + .5 * one
        c.save(); c.translate(W / 2, 1120); c.scale(s, s)
        form(c, 0, 0, 560, 720, "Common Application", LIME, clamp(one), check=prog(t, 5.2, 6.4), big=True)
        c.restore()
        sent = prog(t, 6.3, 6.8)
        if sent > 0:
            for k in range(4):
                a = sent * (1 - prog(t, 6.9, 7.3))
                ang = -math.pi / 2 + (k - 1.5) * .6; d = 380 + 260 * ease_out(sent)
                x = W / 2 + math.cos(ang) * d; y = 1120 + math.sin(ang) * d * .9 + 300
                c.set_source_rgba(*LIME, a); c.arc(x, y, 34, 0, 2 * math.pi); c.fill()
                c.set_source_rgba(*NAVY, a); font(c, 34); c.move_to(x - 10, y + 12); c.show_text("✓")
    end_card(c, t, 7.6, "One common application. Free.")

CLIPS = {"deadlines": clip_deadlines, "noise": clip_noise, "commonapp": clip_commonapp}

def render(name, stills=False):
    fn = CLIPS[name]
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(surf)
    c.set_antialias(cairo.ANTIALIAS_GOOD)
    if stills:
        for ts in (1.6, 3.0, 4.6, 6.3, 8.6):
            c.save(); fn(c, ts); c.restore(); surf.write_to_png(f"still_{name}_{ts}.png")
        return
    out = f"InternSync {name} clip.mp4"; tmp = f".tmp_{name}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for f in range(int(DUR * FPS)):
        c.save(); fn(c, f / FPS); c.restore(); surf.flush()
        p.stdin.write(bytes(surf.get_data()))
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("wrote", out)

if __name__ == "__main__":
    which = sys.argv[1]; stills = "--stills" in sys.argv
    for n in (CLIPS if which == "all" else [which]): render(n, stills)
