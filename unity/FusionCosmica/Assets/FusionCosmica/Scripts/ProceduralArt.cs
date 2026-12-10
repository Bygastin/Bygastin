using UnityEngine;

namespace FusionCosmica
{
    /// <summary>
    /// Todo el arte se genera por código al iniciar: no hace falta importar imágenes.
    /// Cada cuerpo es una esfera sombreada con detalles (cráteres, bandas, océanos) y una carita.
    /// </summary>
    public static class ProceduralArt
    {
        const int BodySize = 128;

        static Sprite square, soft, ringBack, ringFront, swirl;
        static Sprite[] bodies;
        static Sprite comet;

        static readonly Vector3 LightDir = new Vector3(-0.45f, 0.55f, 0.70f).normalized;

        public static Sprite Square { get { if (square == null) square = MakeSquare(); return square; } }
        public static Sprite Soft { get { if (soft == null) soft = MakeSoft(); return soft; } }
        public static Sprite RingBack { get { if (ringBack == null) ringBack = MakeRing(false); return ringBack; } }
        public static Sprite RingFront { get { if (ringFront == null) ringFront = MakeRing(true); return ringFront; } }
        public static Sprite Swirl { get { if (swirl == null) swirl = MakeSwirl(); return swirl; } }

        public static Sprite Body(int tier)
        {
            if (tier < 0)
            {
                if (comet == null) comet = MakeBody(Tiers.Style.Comet, Tiers.CometColor, Color.white, 99, true);
                return comet;
            }
            if (bodies == null) bodies = new Sprite[Tiers.Count];
            if (bodies[tier] == null)
            {
                bool face = Tiers.Styles[tier] != Tiers.Style.BlackHole;
                bodies[tier] = MakeBody(Tiers.Styles[tier], Tiers.BaseColor[tier], Tiers.AccentColor[tier], tier * 31 + 7, face);
            }
            return bodies[tier];
        }

        // ---------- Texturas base ----------

        static Texture2D NewTex(int w, int h)
        {
            var t = new Texture2D(w, h, TextureFormat.RGBA32, false);
            t.filterMode = FilterMode.Bilinear;
            t.wrapMode = TextureWrapMode.Clamp;
            return t;
        }

        static Sprite ToSprite(Texture2D t, float ppu)
        {
            return Sprite.Create(t, new Rect(0, 0, t.width, t.height), new Vector2(0.5f, 0.5f), ppu);
        }

        static Sprite MakeSquare()
        {
            var t = NewTex(4, 4);
            var px = new Color32[16];
            for (int i = 0; i < px.Length; i++) px[i] = new Color32(255, 255, 255, 255);
            t.SetPixels32(px);
            t.Apply();
            return ToSprite(t, 4);
        }

        static Sprite MakeSoft()
        {
            const int S = 64;
            var t = NewTex(S, S);
            var px = new Color[S * S];
            for (int y = 0; y < S; y++)
                for (int x = 0; x < S; x++)
                {
                    float u = (x + 0.5f) / S * 2f - 1f, v = (y + 0.5f) / S * 2f - 1f;
                    float d = Mathf.Sqrt(u * u + v * v);
                    float a = Mathf.Clamp01(1f - d);
                    px[y * S + x] = new Color(1, 1, 1, a * a);
                }
            t.SetPixels(px);
            t.Apply();
            return ToSprite(t, S);
        }

        static Sprite MakeRing(bool frontHalfOnly)
        {
            const int S = 256;
            var t = NewTex(S, S);
            var px = new Color[S * S];
            for (int y = 0; y < S; y++)
                for (int x = 0; x < S; x++)
                {
                    float u = (x + 0.5f) / S * 2f - 1f, v = (y + 0.5f) / S * 2f - 1f;
                    float d = Mathf.Sqrt(u * u + v * v);
                    float a = 0f;
                    if (d > 0.60f && d < 0.97f)
                    {
                        float k = (d - 0.60f) / 0.37f;
                        float bands = 0.55f + 0.45f * Mathf.Sin(k * 26f);
                        float edge = Mathf.Clamp01(Mathf.Min(d - 0.60f, 0.97f - d) * 40f);
                        a = bands * edge * 0.85f;
                    }
                    if (frontHalfOnly && v > 0f) a = 0f;
                    var c = Color.Lerp(Tiers.Hex(0xF5E2B8), Tiers.Hex(0xA9825A), Mathf.Abs(Mathf.Sin(d * 9f)));
                    c.a = a;
                    px[y * S + x] = c;
                }
            t.SetPixels(px);
            t.Apply();
            return ToSprite(t, S);
        }

        static Sprite MakeSwirl()
        {
            const int S = 256;
            var t = NewTex(S, S);
            var px = new Color[S * S];
            Color inner = Tiers.Hex(0xFFD27A), outer = Tiers.Hex(0xB15CFF);
            for (int y = 0; y < S; y++)
                for (int x = 0; x < S; x++)
                {
                    float u = (x + 0.5f) / S * 2f - 1f, v = (y + 0.5f) / S * 2f - 1f;
                    float d = Mathf.Sqrt(u * u + v * v);
                    float ang = Mathf.Atan2(v, u);
                    float arms = 0.5f + 0.5f * Mathf.Sin(ang * 3f + d * 14f);
                    float radial = Mathf.Clamp01((d - 0.42f) * 6f) * Mathf.Clamp01((1f - d) * 3f);
                    var c = Color.Lerp(inner, outer, Mathf.Clamp01((d - 0.45f) / 0.5f));
                    c.a = radial * (0.25f + 0.75f * arms);
                    px[y * S + x] = c;
                }
            t.SetPixels(px);
            t.Apply();
            return ToSprite(t, S);
        }

        // ---------- Cuerpos celestes ----------

        static Sprite MakeBody(Tiers.Style style, Color baseC, Color accent, int seed, bool face)
        {
            const int S = BodySize;
            var t = NewTex(S, S);
            var px = new Color[S * S];

            // Cráteres pre-calculados (posición y radio en espacio -1..1).
            var rng = new System.Random(seed);
            int craterCount = style == Tiers.Style.Moon ? 9 : (style == Tiers.Style.Rock ? 7 : 0);
            var craters = new Vector3[craterCount];
            for (int i = 0; i < craterCount; i++)
                craters[i] = new Vector3((float)rng.NextDouble() * 1.6f - 0.8f, (float)rng.NextDouble() * 1.6f - 0.8f,
                                         0.08f + (float)rng.NextDouble() * 0.17f);

            bool emissive = style == Tiers.Style.Star || style == Tiers.Style.RedDwarf || style == Tiers.Style.BlackHole;

            for (int y = 0; y < S; y++)
                for (int x = 0; x < S; x++)
                {
                    float u = (x + 0.5f) / S * 2f - 1f, v = (y + 0.5f) / S * 2f - 1f;
                    float d = Mathf.Sqrt(u * u + v * v);
                    if (d > 1f) { px[y * S + x] = new Color(0, 0, 0, 0); continue; }

                    float alpha = Mathf.Clamp01((1f - d) * S * 0.5f);
                    Color c = Surface(style, u, v, d, baseC, accent, seed, craters);

                    if (!emissive)
                    {
                        float nz = Mathf.Sqrt(Mathf.Max(0f, 1f - d * d));
                        float lam = Mathf.Clamp01(Vector3.Dot(new Vector3(u, v, nz), LightDir));
                        c *= 0.38f + 0.78f * lam;
                        // Brillo especular suave arriba a la izquierda.
                        float spec = Mathf.Pow(lam, 18f) * 0.35f;
                        c += new Color(spec, spec, spec, 0f);
                        // Atmósfera en el borde.
                        float rim = Mathf.Pow(d, 5f) * 0.45f;
                        c = Color.Lerp(c, Color.Lerp(baseC, Color.white, 0.5f), rim);
                    }
                    else if (style != Tiers.Style.BlackHole)
                    {
                        c = Color.Lerp(c, Color.white, Mathf.Pow(1f - d, 2f) * 0.55f);
                    }

                    if (face) c = Face(c, u, v, style);

                    c.a = alpha;
                    px[y * S + x] = c;
                }

            t.SetPixels(px);
            t.Apply();
            return ToSprite(t, S);
        }

        static Color Surface(Tiers.Style style, float u, float v, float d, Color b, Color a, int seed, Vector3[] craters)
        {
            switch (style)
            {
                case Tiers.Style.Dust:
                {
                    float n = Fbm(u * 4f, v * 4f, seed);
                    float sparkle = Mathf.Pow(Hash(Mathf.FloorToInt(u * 22f), Mathf.FloorToInt(v * 22f), seed), 30f);
                    return Color.Lerp(b, a, n * 0.5f + sparkle);
                }
                case Tiers.Style.Rock:
                case Tiers.Style.Moon:
                {
                    float n = Fbm(u * 3f + 10f, v * 3f, seed);
                    Color c = Color.Lerp(b, a, Mathf.Clamp01(n * 1.2f - 0.1f));
                    for (int i = 0; i < craters.Length; i++)
                    {
                        float cd = Vector2.Distance(new Vector2(u, v), new Vector2(craters[i].x, craters[i].y)) / craters[i].z;
                        if (cd < 1f) c *= 0.78f;
                        else if (cd < 1.25f) c = Color.Lerp(c, Color.white, 0.12f);
                    }
                    return c;
                }
                case Tiers.Style.Mars:
                {
                    float n = Fbm(u * 3f, v * 3f, seed);
                    Color c = Color.Lerp(b, a, Mathf.Clamp01(n * 1.4f - 0.3f));
                    if (v > 0.82f - n * 0.1f) c = Color.Lerp(c, Color.white, 0.85f);
                    return c;
                }
                case Tiers.Style.Ocean:
                {
                    float land = Fbm(u * 2.5f + 3f, v * 2.5f, seed);
                    Color c = land > 0.55f ? a : Color.Lerp(b, Tiers.Hex(0x1B4FA8), Mathf.Clamp01((0.55f - land) * 3f));
                    float cloud = Fbm(u * 3.5f - 7f, v * 6f, seed + 5);
                    if (cloud > 0.6f) c = Color.Lerp(c, Color.white, Mathf.Clamp01((cloud - 0.6f) * 5f));
                    return c;
                }
                case Tiers.Style.Ringed:
                case Tiers.Style.Gas:
                {
                    float w = Fbm(u * 2f, v * 7f, seed) * 1.6f;
                    float k = 0.5f + 0.5f * Mathf.Sin((v * 5.5f + w) * Mathf.PI);
                    Color c = Color.Lerp(b, a, k);
                    if (style == Tiers.Style.Gas)
                    {
                        // Gran tormenta.
                        float sd = new Vector2((u + 0.25f) / 0.3f, (v + 0.35f) / 0.16f).magnitude;
                        if (sd < 1f) c = Color.Lerp(c, Tiers.Hex(0xB8401F), 1f - sd);
                    }
                    return c;
                }
                case Tiers.Style.RedDwarf:
                case Tiers.Style.Star:
                {
                    float n = Fbm(u * 6f, v * 6f, seed);
                    return Color.Lerp(b, a, n);
                }
                case Tiers.Style.BlackHole:
                {
                    float k = Mathf.Clamp01((d - 0.72f) / 0.28f);
                    return Color.Lerp(b, a, k * k);
                }
                default: // Cometa
                {
                    float n = Fbm(u * 4f, v * 4f, seed);
                    return Color.Lerp(b, Color.white, n * 0.7f);
                }
            }
        }

        static Color Face(Color c, float u, float v, Tiers.Style style)
        {
            Color ink = new Color(0.10f, 0.06f, 0.16f, 1f);
            const float eyeX = 0.30f, eyeY = 0.02f, eyeR = 0.13f;
            for (int s = -1; s <= 1; s += 2)
            {
                float ex = u - s * eyeX, ey = v - eyeY;
                float ed = Mathf.Sqrt(ex * ex + (ey * ey) * 0.7f);
                if (ed < eyeR)
                {
                    c = ink;
                    float hx = ex + 0.045f, hy = ey - 0.05f;
                    if (hx * hx + hy * hy < 0.0018f) c = Color.white;
                }
                // Cachetes.
                float bx = u - s * 0.48f, by = v + 0.20f;
                if (bx * bx + by * by < 0.010f) c = Color.Lerp(c, Tiers.Hex(0xFF7BA6), 0.45f);
            }
            // Sonrisa: arco.
            float mx = u, my = v + 0.10f;
            float md = Mathf.Sqrt(mx * mx + my * my);
            if (Mathf.Abs(md - 0.15f) < 0.028f && my < -0.06f) c = ink;
            return c;
        }

        // ---------- Ruido ----------

        static float Hash(int x, int y, int seed)
        {
            unchecked
            {
                int h = x * 374761393 + y * 668265263 + seed * 1442695041;
                h = (h ^ (h >> 13)) * 1274126177;
                h ^= h >> 16;
                return (h & 0x7fffffff) / (float)0x7fffffff;
            }
        }

        static float Noise(float x, float y, int seed)
        {
            int xi = Mathf.FloorToInt(x), yi = Mathf.FloorToInt(y);
            float xf = x - xi, yf = y - yi;
            float sx = xf * xf * (3f - 2f * xf), sy = yf * yf * (3f - 2f * yf);
            float a = Hash(xi, yi, seed), b = Hash(xi + 1, yi, seed);
            float c = Hash(xi, yi + 1, seed), d = Hash(xi + 1, yi + 1, seed);
            return Mathf.Lerp(Mathf.Lerp(a, b, sx), Mathf.Lerp(c, d, sx), sy);
        }

        static float Fbm(float x, float y, int seed)
        {
            float sum = 0f, amp = 0.5f;
            for (int i = 0; i < 4; i++)
            {
                sum += Noise(x, y, seed + i * 17) * amp;
                x *= 2.03f; y *= 2.03f; amp *= 0.5f;
            }
            return sum / 0.9375f;
        }
    }
}
