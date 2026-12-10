using UnityEngine;

namespace FusionCosmica
{
    /// <summary>Un cuerpo celeste con física. Si toca a otro igual, le pide al GameManager fusionarse.</summary>
    public class CosmicBody : MonoBehaviour
    {
        public int Tier { get; private set; }
        public bool IsComet { get { return Tier == Tiers.CometTier; } }
        public bool IsBlackHole { get { return Tier == Tiers.BlackHole; } }
        public float Radius { get; private set; }

        public Rigidbody2D Body { get; private set; }
        public bool Merging;      // ya fue consumido en una fusión
        public bool Held;         // todavía en la mano del jugador
        public float Age;         // segundos desde que se soltó
        public float DangerTime;  // segundos por encima de la línea de peligro

        SpriteRenderer sr;
        Transform spin;
        float popT = 1f;
        bool landed;
        static PhysicsMaterial2D material;

        public static CosmicBody Create(int tier, Vector2 pos, Transform parent)
        {
            var go = new GameObject(tier < 0 ? "Cometa" : Tiers.Names[tier]);
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            var b = go.AddComponent<CosmicBody>();
            b.Setup(tier);
            return b;
        }

        void Setup(int tier)
        {
            Tier = tier;
            Radius = Tiers.RadiusOf(tier);
            transform.localScale = Vector3.one * Radius * 2f;

            sr = gameObject.AddComponent<SpriteRenderer>();
            sr.sprite = ProceduralArt.Body(tier);
            sr.sortingOrder = 10;

            if (material == null)
            {
                material = new PhysicsMaterial2D("Cosmico");
                material.friction = 0.25f;
                material.bounciness = 0.05f;
            }

            var col = gameObject.AddComponent<CircleCollider2D>();
            col.radius = 0.5f;
            col.sharedMaterial = material;

            Body = gameObject.AddComponent<Rigidbody2D>();
            Body.gravityScale = 1.6f;
            Body.useAutoMass = false;
            Body.mass = Radius * Radius * 4f;
#if UNITY_6000_0_OR_NEWER
            Body.angularDamping = 0.6f;
#else
            Body.angularDrag = 0.6f;
#endif
            Body.interpolation = RigidbodyInterpolation2D.Interpolate;
            Body.collisionDetectionMode = CollisionDetectionMode2D.Continuous;

            AddDecor(tier);
        }

        void AddDecor(int tier)
        {
            var style = tier < 0 ? Tiers.Style.Comet : Tiers.Styles[tier];
            switch (style)
            {
                case Tiers.Style.Dust:
                    Child("Brillo", ProceduralArt.Soft, 1.9f, Vector2.one, 0f, 9, new Color(0.8f, 0.7f, 1f, 0.45f));
                    break;
                case Tiers.Style.Ringed:
                    Child("AnilloAtras", ProceduralArt.RingBack, 1f, new Vector2(2.2f, 0.7f), -16f, 9, Color.white);
                    Child("AnilloFrente", ProceduralArt.RingFront, 1f, new Vector2(2.2f, 0.7f), -16f, 11, Color.white);
                    break;
                case Tiers.Style.RedDwarf:
                    Child("Corona", ProceduralArt.Soft, 1.8f, Vector2.one, 0f, 9, new Color(1f, 0.35f, 0.2f, 0.55f));
                    break;
                case Tiers.Style.Star:
                    Child("Corona", ProceduralArt.Soft, 2.1f, Vector2.one, 0f, 9, new Color(1f, 0.9f, 0.5f, 0.6f));
                    break;
                case Tiers.Style.BlackHole:
                    Child("Halo", ProceduralArt.Soft, 2.6f, Vector2.one, 0f, 8, new Color(0.7f, 0.35f, 1f, 0.5f));
                    spin = Child("Disco", ProceduralArt.Swirl, 2.3f, Vector2.one, 0f, 9, Color.white);
                    break;
                case Tiers.Style.Comet:
                    Child("Estela", ProceduralArt.Soft, 2.0f, Vector2.one, 0f, 9, new Color(0.5f, 0.95f, 1f, 0.6f));
                    break;
            }
        }

        Transform Child(string name, Sprite s, float size, Vector2 stretch, float rot, int order, Color c)
        {
            var go = new GameObject(name);
            go.transform.SetParent(transform, false);
            go.transform.localScale = new Vector3(size * stretch.x, size * stretch.y, 1f);
            go.transform.localRotation = Quaternion.Euler(0, 0, rot);
            var r = go.AddComponent<SpriteRenderer>();
            r.sprite = s;
            r.sortingOrder = order;
            r.color = c;
            return go.transform;
        }

        public Vector2 Velocity
        {
#if UNITY_6000_0_OR_NEWER
            get { return Body.linearVelocity; }
            set { Body.linearVelocity = value; }
#else
            get { return Body.velocity; }
            set { Body.velocity = value; }
#endif
        }

        public void SetHeld(bool held)
        {
            Held = held;
            Body.simulated = !held;
        }

        public void Pop()
        {
            popT = 0f;
            transform.localScale = Vector3.one * Radius;
        }

        void Update()
        {
            if (!Held) Age += Time.deltaTime;

            if (popT < 1f)
            {
                popT = Mathf.Min(1f, popT + Time.deltaTime * 3.2f);
                // Rebote elástico: arranca a la mitad, se pasa un poco y se asienta.
                float k = 1f - Mathf.Pow(2f, -10f * popT) * Mathf.Cos(popT * Mathf.PI * 3f) * 0.5f;
                transform.localScale = Vector3.one * Radius * 2f * k;
            }

            if (spin != null) spin.Rotate(0f, 0f, -220f * Time.deltaTime);

            // Parpadeo rojo cuando está en peligro.
            if (DangerTime > 0.4f && !Merging)
            {
                float p = 0.5f + 0.5f * Mathf.Sin(Time.time * 18f);
                sr.color = Color.Lerp(Color.white, new Color(1f, 0.35f, 0.35f), p * 0.7f);
            }
            else sr.color = Color.white;
        }

        void OnCollisionEnter2D(Collision2D c) { Touch(c, true); }
        void OnCollisionStay2D(Collision2D c) { Touch(c, false); }

        void Touch(Collision2D c, bool enter)
        {
            var gm = GameManager.I;
            if (Merging || Held || gm == null) return;

            if (enter && !landed)
            {
                landed = true;
                gm.Audio.Land(c.relativeVelocity.magnitude / 8f);
            }

            var other = c.collider.GetComponent<CosmicBody>();
            if (other == null || other.Merging || other.Held) return;

            if (IsComet)
            {
                if (!other.IsComet && !other.IsBlackHole) gm.CometHit(this, other);
                return;
            }
            if (other.IsComet || IsBlackHole) return;

            // Solo uno de los dos pide la fusión, para no duplicarla.
            if (other.Tier == Tier && GetInstanceID() < other.GetInstanceID())
                gm.Merge(this, other);
        }
    }
}
