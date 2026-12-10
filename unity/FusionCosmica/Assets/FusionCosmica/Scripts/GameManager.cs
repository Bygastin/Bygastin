using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace FusionCosmica
{
    /// <summary>
    /// Bucle del juego: apuntar → soltar → fusionar → combos → no pasar la línea de peligro.
    /// Crea la escena entera por código, así funciona en cualquier escena vacía.
    /// </summary>
    public class GameManager : MonoBehaviour
    {
        public static GameManager I { get; private set; }

        // Recipiente (unidades del mundo).
        public const float HalfWidth = 3f;
        public const float FloorY = -6f;
        public const float TopY = 4.6f;
        public const float DangerY = 3.7f;
        public const float SpawnY = 5.35f;
        const float WallThickness = 0.3f;

        const float DropCooldown = 0.45f;
        const float DangerLimit = 2.5f;
        const float ComboWindow = 1.3f;
        const float CometCost = 100f;

        enum State { Title, Playing, GameOver }

        public ProceduralAudio Audio { get; private set; }
        public Fx Fx { get; private set; }

        State state;
        Camera cam;
        Hud hud;
        Transform world;
        SpriteRenderer dangerLine, guide;
        readonly List<CosmicBody> bodies = new List<CosmicBody>();

        CosmicBody held;
        int nextTier;
        float aimX;
        float cooldown;
        bool waitRelease;
        float stateTime;

        int score, best, highestTier;
        int combo;
        float comboTimer;
        float meter;
        bool cometQueued;
        int screenW, screenH;

        void Awake()
        {
            if (I != null && I != this) { Destroy(gameObject); return; }
            I = this;
            Application.targetFrameRate = 60;
            Physics2D.gravity = new Vector2(0f, -9.81f);
            best = PlayerPrefs.GetInt("fc_best", 0);

            SetupCamera();

            Audio = gameObject.AddComponent<ProceduralAudio>();
            Fx = new GameObject("Efectos").AddComponent<Fx>();
            Fx.transform.SetParent(transform, false);
            Fx.Init(cam);

            world = new GameObject("Mundo").transform;
            world.SetParent(transform, false);
            BuildContainer();

            hud = new GameObject("HUD").AddComponent<Hud>();
            hud.transform.SetParent(transform, false);
            hud.Build(HalfWidth, FloorY, TopY);

            EnterTitle();
        }

        void OnDestroy() { if (I == this) I = null; }

        // ---------- Escena ----------

        void SetupCamera()
        {
            cam = Camera.main;
            if (cam == null)
            {
                var go = new GameObject("Main Camera");
                go.tag = "MainCamera";
                cam = go.AddComponent<Camera>();
                go.AddComponent<AudioListener>();
            }
            cam.orthographic = true;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Tiers.Hex(0x0B0820);
            cam.transform.rotation = Quaternion.identity;
            cam.transform.position = new Vector3(0f, -0.35f, -10f);
            FitCamera();
        }

        void FitCamera()
        {
            screenW = Screen.width;
            screenH = Screen.height;
            float aspect = (float)Screen.width / Mathf.Max(1, Screen.height);
            // Alto mínimo para HUD + recipiente + cadena; ancho mínimo para el recipiente.
            cam.orthographicSize = Mathf.Max(8.1f, (HalfWidth + 0.7f) / aspect);
        }

        void BuildContainer()
        {
            Color wall = new Color(0.55f, 0.45f, 1f, 0.9f);
            float h = TopY - FloorY;

            // Vidrio de fondo.
            Rect("Vidrio", new Vector2(0f, FloorY + h / 2f), new Vector2(HalfWidth * 2f, h), new Color(0.5f, 0.4f, 1f, 0.07f), 1, false);
            // Paredes y piso con colisión.
            Rect("Piso", new Vector2(0f, FloorY - WallThickness / 2f), new Vector2(HalfWidth * 2f + WallThickness * 2f, WallThickness), wall, 5, true);
            Rect("ParedIzq", new Vector2(-HalfWidth - WallThickness / 2f, FloorY + h / 2f), new Vector2(WallThickness, h), wall, 5, true);
            Rect("ParedDer", new Vector2(HalfWidth + WallThickness / 2f, FloorY + h / 2f), new Vector2(WallThickness, h), wall, 5, true);
            // Brillo de las paredes.
            Rect("BrilloIzq", new Vector2(-HalfWidth - WallThickness / 2f, FloorY + h / 2f), new Vector2(WallThickness * 3f, h), new Color(0.6f, 0.4f, 1f, 0.12f), 4, false);
            Rect("BrilloDer", new Vector2(HalfWidth + WallThickness / 2f, FloorY + h / 2f), new Vector2(WallThickness * 3f, h), new Color(0.6f, 0.4f, 1f, 0.12f), 4, false);

            dangerLine = Rect("LineaPeligro", new Vector2(0f, DangerY), new Vector2(HalfWidth * 2f, 0.05f), new Color(1f, 0.35f, 0.45f, 0.35f), 6, false);
            guide = Rect("Guia", new Vector2(0f, 0f), new Vector2(0.06f, 1f), new Color(1f, 1f, 1f, 0.18f), 3, false);
        }

        SpriteRenderer Rect(string name, Vector2 pos, Vector2 size, Color c, int order, bool solid)
        {
            var go = new GameObject(name);
            go.transform.SetParent(world, false);
            go.transform.position = pos;
            go.transform.localScale = new Vector3(size.x, size.y, 1f);
            var r = go.AddComponent<SpriteRenderer>();
            r.sprite = ProceduralArt.Square;
            r.color = c;
            r.sortingOrder = order;
            if (solid) go.AddComponent<BoxCollider2D>().size = Vector2.one;
            return r;
        }

        // ---------- Estados ----------

        void EnterTitle()
        {
            state = State.Title;
            stateTime = 0f;
            hud.ShowOverlay("FUSIÓN CÓSMICA",
                "Uní dos iguales para crear el siguiente.\nLlegá al agujero negro.",
                "Tocá o hacé clic para empezar\n← → / mouse: apuntar · soltar: tirar · M: sonido");
            guide.enabled = false;
        }

        void StartGame()
        {
            ClearBodies();
            score = 0;
            combo = 0;
            comboTimer = 0f;
            meter = 0f;
            cometQueued = false;
            highestTier = -1;
            aimX = 0f;
            cooldown = 0.2f;
            nextTier = RollTier();
            state = State.Playing;
            stateTime = 0f;
            hud.HideOverlay();
            hud.SetScore(0, best, true);
            hud.SetMeter(0f, false);
            hud.SetReached(-1);
            hud.SetNext(nextTier);
            guide.enabled = true;
        }

        void GameOver()
        {
            state = State.GameOver;
            stateTime = 0f;
            if (held != null) { Destroy(held.gameObject); held = null; }
            guide.enabled = false;
            bool record = score > best;
            if (record)
            {
                best = score;
                PlayerPrefs.SetInt("fc_best", best);
                PlayerPrefs.Save();
            }
            hud.SetScore(score, best, true);
            string reached = highestTier >= 0 ? "Llegaste a: " + Tiers.Names[highestTier] : "";
            hud.ShowOverlay(record ? "¡NUEVO RÉCORD!" : "SE DESBORDÓ",
                score.ToString("N0") + " puntos\n" + reached,
                "Tocá para jugar otra vez (R)");
            Audio.GameOver();
            Fx.Shake(0.9f);
        }

        void ClearBodies()
        {
            for (int i = bodies.Count - 1; i >= 0; i--)
                if (bodies[i] != null) Destroy(bodies[i].gameObject);
            bodies.Clear();
            if (held != null) { Destroy(held.gameObject); held = null; }
        }

        // ---------- Bucle ----------

        void Update()
        {
            if (Screen.width != screenW || Screen.height != screenH) FitCamera();
            if (InputBridge.MuteKey()) Audio.ToggleMute();
            stateTime += Time.deltaTime;

            switch (state)
            {
                case State.Title:
                    if (InputBridge.PointerDown() || InputBridge.DropKey())
                    {
                        waitRelease = InputBridge.PointerHeld();
                        StartGame();
                    }
                    break;

                case State.Playing:
                    UpdatePlaying();
                    break;

                case State.GameOver:
                    if (stateTime > 0.8f && (InputBridge.PointerDown() || InputBridge.DropKey() || InputBridge.RestartKey()))
                    {
                        waitRelease = InputBridge.PointerHeld();
                        StartGame();
                    }
                    break;
            }
        }

        void UpdatePlaying()
        {
            float dt = Time.deltaTime;
            if (InputBridge.RestartKey()) { StartGame(); return; }

            // Apuntar.
            float key = InputBridge.KeyAxis();
            if (key != 0f) aimX += key * 6f * dt;
            else if (InputBridge.PointerMovedThisFrame() || InputBridge.PointerHeld())
                aimX = cam.ScreenToWorldPoint(InputBridge.PointerPosition()).x;

            // Pieza en la mano.
            if (held == null)
            {
                cooldown -= dt;
                if (cooldown <= 0f) SpawnHeld();
            }
            if (held != null)
            {
                float r = held.Radius;
                aimX = Mathf.Clamp(aimX, -HalfWidth + r, HalfWidth - r);
                var target = new Vector3(aimX, SpawnY, 0f);
                held.transform.position = Vector3.Lerp(held.transform.position, target, 1f - Mathf.Exp(-dt * 25f));
                guide.transform.position = new Vector3(held.transform.position.x, (SpawnY + FloorY) / 2f, 0f);
                guide.transform.localScale = new Vector3(0.05f, SpawnY - FloorY, 1f);
                guide.enabled = true;

                if (waitRelease)
                {
                    if (!InputBridge.PointerHeld()) waitRelease = false;
                }
                else if (InputBridge.PointerUp() || InputBridge.DropKey())
                {
                    DropHeld();
                }
            }
            else guide.enabled = false;

            // Combo.
            if (comboTimer > 0f)
            {
                comboTimer -= dt;
                if (comboTimer <= 0f) combo = 0;
            }

            // Peligro: si algo queda arriba de la línea demasiado tiempo, se pierde.
            float worst = 0f;
            for (int i = bodies.Count - 1; i >= 0; i--)
            {
                var b = bodies[i];
                if (b == null) { bodies.RemoveAt(i); continue; }
                if (b.Held || b.Merging || b.IsBlackHole || b.Age < 1.2f) { b.DangerTime = 0f; continue; }
                if (b.transform.position.y + b.Radius > DangerY) b.DangerTime += dt;
                else b.DangerTime = Mathf.Max(0f, b.DangerTime - dt * 2f);
                worst = Mathf.Max(worst, b.DangerTime);
            }
            float pulse = worst > 0f ? 0.5f + 0.5f * Mathf.Sin(Time.time * (8f + worst * 6f)) : 0f;
            dangerLine.color = new Color(1f, 0.35f, 0.45f, 0.3f + pulse * 0.6f);
            if (worst > DangerLimit) GameOver();
        }

        int RollTier()
        {
            // Las piezas que caen son chicas; se desbloquean más a medida que avanzás.
            int max = Mathf.Clamp(highestTier - 1, 2, 4);
            float[] w = { 0.32f, 0.27f, 0.20f, 0.13f, 0.08f };
            float total = 0f;
            for (int i = 0; i <= max; i++) total += w[i];
            float r = Random.value * total;
            for (int i = 0; i <= max; i++)
            {
                r -= w[i];
                if (r <= 0f) return i;
            }
            return 0;
        }

        void SpawnHeld()
        {
            int tier = nextTier;
            if (cometQueued)
            {
                tier = Tiers.CometTier;
                cometQueued = false;
            }
            else nextTier = RollTier();

            held = CosmicBody.Create(tier, new Vector2(aimX, SpawnY + 0.6f), world);
            held.SetHeld(true);
            held.Pop();
            bodies.Add(held);
            hud.SetNext(cometQueued ? Tiers.CometTier : nextTier);
        }

        void DropHeld()
        {
            held.SetHeld(false);
            held.Velocity = new Vector2(0f, -1.5f);
            if (held.IsComet) Audio.Comet(); else Audio.Drop();
            held = null;
            cooldown = DropCooldown;
        }

        // ---------- Fusiones ----------

        CosmicBody SpawnFree(int tier, Vector2 pos, Vector2 vel)
        {
            var b = CosmicBody.Create(tier, pos, world);
            b.Age = 1f;
            b.Velocity = vel;
            b.Pop();
            bodies.Add(b);
            return b;
        }

        public void Merge(CosmicBody a, CosmicBody b)
        {
            if (state != State.Playing || a.Merging || b.Merging || a.Tier != b.Tier || a.Tier >= Tiers.BlackHole) return;
            a.Merging = b.Merging = true;
            Vector2 pos = (a.transform.position + b.transform.position) / 2f;
            Vector2 vel = (a.Velocity + b.Velocity) / 2f;
            int tier = a.Tier + 1;
            Destroy(a.gameObject);
            Destroy(b.gameObject);
            Created(tier, pos, vel);
        }

        public void CometHit(CosmicBody comet, CosmicBody target)
        {
            if (state != State.Playing || comet.Merging || target.Merging || target.Tier >= Tiers.BlackHole) return;
            comet.Merging = target.Merging = true;
            Vector2 pos = target.transform.position;
            Vector2 vel = target.Velocity;
            int tier = target.Tier + 1;
            Destroy(comet.gameObject);
            Destroy(target.gameObject);
            Fx.Burst(pos, Tiers.CometColor, 24, 6f, 0.35f);
            Fx.Text(pos + Vector2.up * 0.8f, "¡COMETA!", Tiers.CometColor, 0.45f);
            Audio.Comet();
            Created(tier, pos, vel);
        }

        void Created(int tier, Vector2 pos, Vector2 vel)
        {
            float r = Tiers.RadiusOf(tier);
            // Que la nueva pieza no aparezca metida en la pared.
            pos.x = Mathf.Clamp(pos.x, -HalfWidth + r, HalfWidth - r);
            pos.y = Mathf.Max(pos.y, FloorY + r);

            var nb = SpawnFree(tier, pos, vel * 0.5f);

            combo = comboTimer > 0f ? combo + 1 : 1;
            comboTimer = ComboWindow;
            int mult = Mathf.Min(combo, 5);
            int pts = Tiers.Points(tier) * mult;
            AddScore(pts);

            if (tier > highestTier)
            {
                bool first = highestTier >= 0 && tier >= 4;
                highestTier = tier;
                hud.SetReached(highestTier);
                if (first) Fx.Text(pos + Vector2.up * (r + 0.9f), "¡NUEVO: " + Tiers.Names[tier].ToUpper() + "!", Tiers.Hex(0xFFD86B), 0.36f);
            }

            Color c = Tiers.BaseColor[tier];
            Fx.Burst(pos, Color.Lerp(c, Color.white, 0.3f), 10 + tier * 3, 3f + tier * 0.6f, 0.2f + r * 0.25f);
            Fx.Ring(pos, Color.Lerp(c, Color.white, 0.4f), r);
            Fx.Shake(0.12f + tier * 0.05f + (combo - 1) * 0.04f);
            Fx.Text(pos + Vector2.up * 0.3f, "+" + pts + (mult > 1 ? "  x" + mult : ""), Color.white, 0.32f + Mathf.Min(combo, 5) * 0.04f);
            if (combo >= 3) Fx.Text(pos + Vector2.up * 1.1f, "¡COMBO x" + combo + "!", Tiers.Hex(0xFF9BD2), 0.5f);
            Audio.Pop(tier, combo);

            // La energía de las fusiones carga el cometa (que se une con cualquier cosa).
            if (!cometQueued)
            {
                meter += (tier + 1) * 4f;
                if (meter >= CometCost)
                {
                    meter = 0f;
                    cometQueued = true;
                    hud.SetNext(Tiers.CometTier);
                }
                hud.SetMeter(meter / CometCost, cometQueued);
            }

            if (tier == Tiers.BlackHole) StartCoroutine(BlackHoleRoutine(nb));
        }

        void AddScore(int pts)
        {
            score += pts;
            hud.SetScore(score, Mathf.Max(best, score), false);
        }

        /// <summary>
        /// El giro del juego: el agujero negro se traga todo lo que tiene cerca (más puntos)
        /// y después colapsa, liberando espacio.
        /// </summary>
        IEnumerator BlackHoleRoutine(CosmicBody hole)
        {
            hole.Merging = true; // no participa de fusiones ni del peligro
            hole.Body.bodyType = RigidbodyType2D.Kinematic;
            hole.Velocity = Vector2.zero;
            Audio.BlackHole();
            Fx.Shake(1.1f);
            Fx.Text((Vector2)hole.transform.position + Vector2.up * 1.8f, "¡AGUJERO NEGRO!", Tiers.Hex(0xD7A6FF), 0.6f);

            const float duration = 1.8f;
            float t = 0f;
            int swallowed = 0;
            while (t < duration && hole != null)
            {
                t += Time.fixedDeltaTime;
                Vector2 hp = hole.transform.position;
                float reach = 4.5f;
                for (int i = bodies.Count - 1; i >= 0; i--)
                {
                    var b = bodies[i];
                    if (b == null || b == hole || b.Held || b.Merging) continue;
                    Vector2 d = hp - (Vector2)b.transform.position;
                    float dist = d.magnitude;
                    if (dist > reach) continue;
                    if (dist < hole.Radius + b.Radius * 0.5f)
                    {
                        b.Merging = true;
                        int pts = Tiers.Points(b.Tier < 0 ? 0 : b.Tier) * 2;
                        AddScore(pts);
                        Fx.Burst(b.transform.position, new Color(0.75f, 0.45f, 1f), 8, 3f, 0.25f);
                        Audio.Pop(Mathf.Max(0, b.Tier), 1);
                        Destroy(b.gameObject);
                        swallowed++;
                        continue;
                    }
                    float pull = 40f * (1f - dist / reach) + 6f;
                    b.Body.AddForce(d.normalized * pull * b.Body.mass);
                }
                yield return new WaitForFixedUpdate();
            }

            if (hole == null) yield break;
            // Colapso.
            Vector2 p = hole.transform.position;
            float s = hole.transform.localScale.x;
            for (float k = 0f; k < 1f && hole != null; k += Time.deltaTime * 2.5f)
            {
                hole.transform.localScale = Vector3.one * s * (1f - k);
                yield return null;
            }
            if (hole != null) Destroy(hole.gameObject);
            int bonus = 1000 + swallowed * 150;
            AddScore(bonus);
            Fx.Burst(p, Color.white, 60, 10f, 0.4f);
            Fx.Ring(p, new Color(0.8f, 0.6f, 1f), 2.5f);
            Fx.Text(p, "+" + bonus.ToString("N0") + " ¡COLAPSO!", Color.white, 0.55f);
            Fx.Shake(1.3f);
        }
    }
}
