using System.Collections.Generic;
using UnityEngine;

namespace FusionCosmica
{
    /// <summary>"Jugo": temblor de cámara, partículas, textos flotantes y fondo de estrellas.</summary>
    public class Fx : MonoBehaviour
    {
        class Particle
        {
            public SpriteRenderer R;
            public Vector2 Vel;
            public float Life, MaxLife, Size;
            public Color Color;
        }

        class Popup
        {
            public TextMesh T;
            public float Life;
            public Color Color;
        }

        readonly List<Particle> particles = new List<Particle>();
        readonly Stack<Particle> pool = new Stack<Particle>();
        readonly List<Popup> popups = new List<Popup>();
        readonly List<SpriteRenderer> stars = new List<SpriteRenderer>();
        readonly List<float> starPhase = new List<float>();

        Camera cam;
        Vector3 camBase;
        float shake;

        public void Init(Camera c)
        {
            cam = c;
            camBase = cam.transform.position;
            BuildBackground();
        }

        public void SetCameraBase(Vector3 p) { camBase = p; }

        public void Shake(float amount) { shake = Mathf.Max(shake, amount); }

        public void Burst(Vector2 pos, Color color, int count, float speed, float size)
        {
            for (int i = 0; i < count; i++)
            {
                Particle p = pool.Count > 0 ? pool.Pop() : NewParticle();
                p.R.gameObject.SetActive(true);
                p.R.transform.position = pos;
                float a = Random.value * Mathf.PI * 2f;
                p.Vel = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * speed * Random.Range(0.35f, 1f);
                p.MaxLife = p.Life = Random.Range(0.35f, 0.8f);
                p.Size = size * Random.Range(0.5f, 1.2f);
                p.Color = Color.Lerp(color, Color.white, Random.value * 0.5f);
                particles.Add(p);
            }
        }

        public void Ring(Vector2 pos, Color color, float radius)
        {
            // Onda expansiva: una partícula grande que crece y se desvanece.
            Particle p = pool.Count > 0 ? pool.Pop() : NewParticle();
            p.R.gameObject.SetActive(true);
            p.R.transform.position = pos;
            p.Vel = Vector2.zero;
            p.MaxLife = p.Life = 0.45f;
            p.Size = -radius * 3f; // tamaño negativo = crece en vez de achicarse
            p.Color = color;
            particles.Add(p);
        }

        public void Text(Vector2 pos, string text, Color color, float height)
        {
            var t = Hud.MakeText("Popup", transform, pos, height, TextAnchor.MiddleCenter, color, 40);
            t.text = text;
            popups.Add(new Popup { T = t, Life = 1f, Color = color });
        }

        Particle NewParticle()
        {
            var go = new GameObject("Particula");
            go.transform.SetParent(transform, false);
            var r = go.AddComponent<SpriteRenderer>();
            r.sprite = ProceduralArt.Soft;
            r.sortingOrder = 20;
            return new Particle { R = r };
        }

        void BuildBackground()
        {
            var bg = new GameObject("Fondo").transform;
            bg.SetParent(transform, false);

            Color[] neb = { new Color(0.45f, 0.2f, 0.8f, 0.16f), new Color(0.1f, 0.35f, 0.8f, 0.14f), new Color(0.8f, 0.2f, 0.5f, 0.10f) };
            Vector2[] nebPos = { new Vector2(-4f, 3f), new Vector2(4.5f, -2f), new Vector2(-1f, -6f) };
            for (int i = 0; i < neb.Length; i++)
            {
                var go = new GameObject("Nebulosa");
                go.transform.SetParent(bg, false);
                go.transform.position = nebPos[i];
                go.transform.localScale = Vector3.one * (11f + i * 2f);
                var r = go.AddComponent<SpriteRenderer>();
                r.sprite = ProceduralArt.Soft;
                r.color = neb[i];
                r.sortingOrder = -20;
            }

            for (int i = 0; i < 160; i++)
            {
                var go = new GameObject("Estrella");
                go.transform.SetParent(bg, false);
                go.transform.position = new Vector3(Random.Range(-16f, 16f), Random.Range(-11f, 11f), 0f);
                go.transform.localScale = Vector3.one * Random.Range(0.05f, 0.16f);
                var r = go.AddComponent<SpriteRenderer>();
                r.sprite = ProceduralArt.Soft;
                r.sortingOrder = -19;
                stars.Add(r);
                starPhase.Add(Random.value * 10f);
            }
        }

        void Update()
        {
            float dt = Time.deltaTime;

            // Temblor de cámara.
            if (cam != null)
            {
                shake = Mathf.Max(0f, shake - dt * 2.5f);
                Vector2 off = shake > 0f ? Random.insideUnitCircle * shake * shake * 0.6f : Vector2.zero;
                cam.transform.position = camBase + (Vector3)off;
            }

            for (int i = particles.Count - 1; i >= 0; i--)
            {
                var p = particles[i];
                p.Life -= dt;
                if (p.Life <= 0f)
                {
                    p.R.gameObject.SetActive(false);
                    pool.Push(p);
                    particles.RemoveAt(i);
                    continue;
                }
                float k = p.Life / p.MaxLife;
                p.Vel *= 1f - dt * 2.5f;
                p.R.transform.position += (Vector3)(p.Vel * dt);
                float size = p.Size >= 0f ? p.Size * k : -p.Size * (1f - k);
                p.R.transform.localScale = Vector3.one * size;
                var c = p.Color;
                c.a *= k;
                p.R.color = c;
            }

            for (int i = popups.Count - 1; i >= 0; i--)
            {
                var p = popups[i];
                p.Life -= dt * 0.9f;
                if (p.Life <= 0f)
                {
                    Destroy(p.T.gameObject);
                    popups.RemoveAt(i);
                    continue;
                }
                p.T.transform.position += Vector3.up * dt * 0.9f;
                var c = p.Color;
                c.a = Mathf.Clamp01(p.Life * 2f);
                p.T.color = c;
            }

            float t = Time.time;
            for (int i = 0; i < stars.Count; i++)
                stars[i].color = new Color(1f, 1f, 1f, 0.35f + 0.45f * Mathf.Sin(t * 1.3f + starPhase[i]) * 0.5f + 0.2f);
        }
    }
}
