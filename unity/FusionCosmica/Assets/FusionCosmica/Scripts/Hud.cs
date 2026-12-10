using UnityEngine;

namespace FusionCosmica
{
    /// <summary>
    /// Interfaz en el mundo (TextMesh + sprites): puntaje, siguiente pieza, barra de cometa,
    /// cadena de evolución y pantallas de inicio / fin. No depende de paquetes de UI.
    /// </summary>
    public class Hud : MonoBehaviour
    {
        static Font font;

        public static Font UiFont
        {
            get
            {
                if (font == null)
                {
#if UNITY_2022_2_OR_NEWER
                    font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
#else
                    font = Resources.GetBuiltinResource<Font>("Arial.ttf");
#endif
                }
                return font;
            }
        }

        public static TextMesh MakeText(string name, Transform parent, Vector2 pos, float height, TextAnchor anchor, Color color, int order)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            var t = go.AddComponent<TextMesh>();
            t.font = UiFont;
            t.fontSize = 64;
            t.characterSize = height / 6.4f; // altura en unidades ~= fontSize * characterSize / 10
            t.anchor = anchor;
            t.alignment = anchor == TextAnchor.MiddleLeft || anchor == TextAnchor.UpperLeft || anchor == TextAnchor.LowerLeft
                ? TextAlignment.Left
                : (anchor == TextAnchor.MiddleRight || anchor == TextAnchor.UpperRight || anchor == TextAnchor.LowerRight ? TextAlignment.Right : TextAlignment.Center);
            t.color = color;
            var mr = go.GetComponent<MeshRenderer>();
            mr.sharedMaterial = UiFont.material;
            mr.sortingOrder = order;
            return t;
        }

        static SpriteRenderer MakeSprite(string name, Transform parent, Sprite s, Vector2 pos, Vector2 scale, Color c, int order)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.localScale = new Vector3(scale.x, scale.y, 1f);
            var r = go.AddComponent<SpriteRenderer>();
            r.sprite = s;
            r.color = c;
            r.sortingOrder = order;
            return r;
        }

        static readonly Color Ink = new Color(0.93f, 0.90f, 1f);
        static readonly Color Dim = new Color(0.65f, 0.60f, 0.85f);
        static readonly Color Gold = Tiers.Hex(0xFFD86B);

        TextMesh scoreText, bestText, nextLabel, meterLabel;
        SpriteRenderer nextIcon, nextGlow, meterFill;
        SpriteRenderer[] chart;
        Transform overlay;
        TextMesh overlayTitle, overlaySub, overlayHint;
        float shownScore;
        int targetScore;
        float meterWidth;
        float meterLeft;

        public void Build(float halfWidth, float floorY, float topY)
        {
            float row1 = topY + 2.6f, row2 = topY + 1.95f, row3 = topY + 1.35f;

            MakeText("EtiquetaPuntos", transform, new Vector2(-halfWidth, row1), 0.32f, TextAnchor.MiddleLeft, Dim, 50).text = "PUNTOS";
            scoreText = MakeText("Puntos", transform, new Vector2(-halfWidth, row2), 0.75f, TextAnchor.MiddleLeft, Ink, 50);
            bestText = MakeText("Record", transform, new Vector2(-halfWidth, row3), 0.30f, TextAnchor.MiddleLeft, Gold, 50);

            float nx = halfWidth - 0.6f;
            nextLabel = MakeText("EtiquetaSiguiente", transform, new Vector2(nx, row1), 0.32f, TextAnchor.MiddleCenter, Dim, 50);
            nextLabel.text = "SIGUIENTE";
            nextGlow = MakeSprite("SiguienteBrillo", transform, ProceduralArt.Soft, new Vector2(nx, row2 - 0.1f), Vector2.one * 1.6f, new Color(0.6f, 0.5f, 1f, 0.35f), 49);
            nextIcon = MakeSprite("Siguiente", transform, ProceduralArt.Body(0), new Vector2(nx, row2 - 0.1f), Vector2.one * 0.8f, Color.white, 50);

            // Cadena de evolución bajo el recipiente.
            chart = new SpriteRenderer[Tiers.Count];
            float y = floorY - 0.75f;
            float step = (halfWidth * 2f) / (Tiers.Count - 1);
            for (int i = 0; i < Tiers.Count; i++)
            {
                float size = 0.30f + 0.20f * i / (Tiers.Count - 1);
                chart[i] = MakeSprite("Cadena" + i, transform, ProceduralArt.Body(i), new Vector2(-halfWidth + step * i, y), Vector2.one * size, Color.white, 50);
            }

            // Barra del cometa.
            float by = floorY - 1.55f;
            meterLabel = MakeText("EtiquetaCometa", transform, new Vector2(-halfWidth, by), 0.30f, TextAnchor.MiddleLeft, Dim, 50);
            meterLeft = -halfWidth + 1.75f;
            meterWidth = halfWidth * 2f - 1.75f;
            MakeSprite("BarraFondo", transform, ProceduralArt.Square, new Vector2(meterLeft + meterWidth / 2f, by), new Vector2(meterWidth, 0.22f), new Color(1f, 1f, 1f, 0.12f), 50);
            meterFill = MakeSprite("BarraRelleno", transform, ProceduralArt.Square, new Vector2(meterLeft, by), new Vector2(0.01f, 0.22f), Tiers.CometColor, 51);

            // Panel central.
            overlay = new GameObject("Panel").transform;
            overlay.SetParent(transform, false);
            MakeSprite("PanelFondo", overlay, ProceduralArt.Square, new Vector2(0f, 0.3f), new Vector2(halfWidth * 2f + 0.8f, 4.6f), new Color(0.05f, 0.03f, 0.12f, 0.82f), 60);
            overlayTitle = MakeText("PanelTitulo", overlay, new Vector2(0f, 1.6f), 0.85f, TextAnchor.MiddleCenter, Ink, 61);
            overlaySub = MakeText("PanelSub", overlay, new Vector2(0f, 0.45f), 0.38f, TextAnchor.MiddleCenter, Gold, 61);
            overlayHint = MakeText("PanelAyuda", overlay, new Vector2(0f, -0.85f), 0.27f, TextAnchor.MiddleCenter, Dim, 61);

            SetScore(0, 0, true);
            SetMeter(0f, false);
            SetReached(-1);
        }

        public void SetScore(int score, int best, bool instant)
        {
            targetScore = score;
            if (instant) shownScore = score;
            bestText.text = "RÉCORD  " + best.ToString("N0");
        }

        public void SetNext(int tier)
        {
            nextIcon.sprite = ProceduralArt.Body(tier);
            nextLabel.text = tier < 0 ? "¡COMETA!" : "SIGUIENTE";
            nextGlow.color = tier < 0 ? new Color(0.5f, 0.95f, 1f, 0.6f) : new Color(0.6f, 0.5f, 1f, 0.35f);
        }

        public void SetMeter(float fill, bool ready)
        {
            fill = Mathf.Clamp01(fill);
            float w = Mathf.Max(0.01f, meterWidth * fill);
            meterFill.transform.localScale = new Vector3(w, 0.22f, 1f);
            meterFill.transform.position = new Vector3(meterLeft + w / 2f, meterFill.transform.position.y, 0f);
            meterLabel.text = ready ? "¡COMETA!" : "COMETA";
        }

        public void SetReached(int highest)
        {
            for (int i = 0; i < chart.Length; i++)
                chart[i].color = i <= highest ? Color.white : new Color(1f, 1f, 1f, 0.22f);
        }

        public void ShowOverlay(string title, string sub, string hint)
        {
            overlay.gameObject.SetActive(true);
            overlayTitle.text = title;
            overlaySub.text = sub;
            overlayHint.text = hint;
        }

        public void HideOverlay() { overlay.gameObject.SetActive(false); }

        void Update()
        {
            shownScore = Mathf.MoveTowards(shownScore, targetScore, Mathf.Max(20f, (targetScore - shownScore) * 8f) * Time.deltaTime);
            scoreText.text = Mathf.RoundToInt(shownScore).ToString("N0");

            // Pulso suave en la pieza siguiente y en la barra llena.
            float p = 1f + Mathf.Sin(Time.time * 3f) * 0.05f;
            nextIcon.transform.localScale = Vector3.one * 0.8f * p;
            if (meterLabel.text == "¡COMETA!")
                meterFill.color = Color.Lerp(Tiers.CometColor, Color.white, 0.5f + 0.5f * Mathf.Sin(Time.time * 8f));
            else meterFill.color = Tiers.CometColor;

            if (overlay.gameObject.activeSelf)
                overlayHint.color = new Color(Dim.r, Dim.g, Dim.b, 0.55f + 0.45f * Mathf.Sin(Time.time * 4f));
        }
    }
}
