using UnityEngine;

namespace FusionCosmica
{
    /// <summary>Sonidos sintetizados por código (sin archivos de audio).</summary>
    public class ProceduralAudio : MonoBehaviour
    {
        const int Rate = 44100;

        AudioClip[] pops;
        AudioClip drop, land, combo, blackHole, gameOver, comet, ambient;
        AudioSource[] voices;
        int nextVoice;
        AudioSource music;

        public bool Muted { get; private set; }

        void Awake()
        {
            // Escala pentatónica descendente: cuanto más grande el cuerpo, más grave el "bloop".
            int[] semis = { 24, 21, 19, 16, 14, 12, 9, 7, 4, 2, 0 };
            pops = new AudioClip[Tiers.Count];
            for (int i = 0; i < Tiers.Count; i++)
                pops[i] = Bloop("pop" + i, 196f * Mathf.Pow(2f, semis[i] / 12f), 0.22f + i * 0.02f);

            drop = Bloop("drop", 330f, 0.10f);
            land = Thud();
            combo = Chime();
            blackHole = Sweep();
            gameOver = Fall();
            comet = Sparkle();
            ambient = Pad();

            voices = new AudioSource[8];
            for (int i = 0; i < voices.Length; i++)
            {
                voices[i] = gameObject.AddComponent<AudioSource>();
                voices[i].playOnAwake = false;
            }
            music = gameObject.AddComponent<AudioSource>();
            music.clip = ambient;
            music.loop = true;
            music.volume = 0.18f;
            music.Play();

            Muted = PlayerPrefs.GetInt("fc_muted", 0) == 1;
            AudioListener.volume = Muted ? 0f : 1f;
        }

        public void ToggleMute()
        {
            Muted = !Muted;
            AudioListener.volume = Muted ? 0f : 1f;
            PlayerPrefs.SetInt("fc_muted", Muted ? 1 : 0);
        }

        void Play(AudioClip c, float vol, float pitch)
        {
            var s = voices[nextVoice];
            nextVoice = (nextVoice + 1) % voices.Length;
            s.pitch = pitch;
            s.PlayOneShot(c, vol);
        }

        public void Pop(int tier, int comboCount)
        {
            Play(pops[Mathf.Clamp(tier, 0, Tiers.Count - 1)], 0.7f, 1f + Mathf.Min(comboCount, 6) * 0.04f);
            if (comboCount >= 2) Play(combo, 0.35f, 1f + comboCount * 0.08f);
        }
        public void Drop() { Play(drop, 0.35f, Random.Range(0.95f, 1.05f)); }
        public void Land(float strength) { Play(land, Mathf.Clamp01(strength) * 0.5f, Random.Range(0.9f, 1.1f)); }
        public void BlackHole() { Play(blackHole, 0.9f, 1f); }
        public void GameOver() { Play(gameOver, 0.8f, 1f); }
        public void Comet() { Play(comet, 0.6f, 1f); }

        // ---------- Síntesis ----------

        static AudioClip Make(string name, float[] data)
        {
            var c = AudioClip.Create(name, data.Length, 1, Rate, false);
            c.SetData(data, 0);
            return c;
        }

        static AudioClip Bloop(string name, float f0, float dur)
        {
            int n = (int)(Rate * dur);
            var d = new float[n];
            float phase = 0f;
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                float f = f0 * (1f + 0.6f * Mathf.Exp(-t * 28f));
                phase += 2f * Mathf.PI * f / Rate;
                float env = Mathf.Min(1f, t * 400f) * Mathf.Exp(-t * 9f);
                d[i] = (Mathf.Sin(phase) * 0.8f + Mathf.Sin(phase * 2f) * 0.2f) * env * 0.6f;
            }
            return Make(name, d);
        }

        static AudioClip Thud()
        {
            int n = (int)(Rate * 0.12f);
            var d = new float[n];
            var r = new System.Random(3);
            float phase = 0f;
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                phase += 2f * Mathf.PI * (90f + 60f * Mathf.Exp(-t * 40f)) / Rate;
                float env = Mathf.Exp(-t * 35f);
                d[i] = (Mathf.Sin(phase) * 0.8f + ((float)r.NextDouble() * 2f - 1f) * 0.15f) * env * 0.7f;
            }
            return Make("land", d);
        }

        static AudioClip Chime()
        {
            int n = (int)(Rate * 0.35f);
            var d = new float[n];
            float[] fs = { 1046.5f, 1318.5f, 1568f };
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                float s = 0f;
                for (int k = 0; k < fs.Length; k++)
                {
                    float start = k * 0.05f;
                    if (t < start) continue;
                    float tt = t - start;
                    s += Mathf.Sin(2f * Mathf.PI * fs[k] * tt) * Mathf.Exp(-tt * 10f);
                }
                d[i] = s * 0.25f;
            }
            return Make("combo", d);
        }

        static AudioClip Sweep()
        {
            int n = (int)(Rate * 1.8f);
            var d = new float[n];
            var r = new System.Random(9);
            float phase = 0f, lp = 0f;
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                float k = t / 1.8f;
                phase += 2f * Mathf.PI * Mathf.Lerp(420f, 35f, k) / Rate;
                lp += (((float)r.NextDouble() * 2f - 1f) - lp) * 0.05f;
                float env = Mathf.Min(1f, t * 6f) * (1f - k);
                d[i] = (Mathf.Sin(phase) * 0.6f + lp * 1.4f) * env * 0.6f;
            }
            return Make("blackhole", d);
        }

        static AudioClip Fall()
        {
            int n = (int)(Rate * 1.1f);
            var d = new float[n];
            float[] notes = { 392f, 311f, 233f };
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                int idx = Mathf.Min(2, (int)(t / 0.28f));
                float tt = t - idx * 0.28f;
                float env = Mathf.Min(1f, tt * 200f) * Mathf.Exp(-tt * (idx == 2 ? 3f : 7f));
                float f = notes[idx];
                d[i] = (Mathf.Sin(2f * Mathf.PI * f * t) + 0.3f * Mathf.Sin(4f * Mathf.PI * f * t)) * env * 0.35f;
            }
            return Make("gameover", d);
        }

        static AudioClip Sparkle()
        {
            int n = (int)(Rate * 0.5f);
            var d = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                float f = 1400f + 900f * Mathf.Sin(t * 60f);
                d[i] = Mathf.Sin(2f * Mathf.PI * f * t) * Mathf.Exp(-t * 6f) * 0.3f;
            }
            return Make("comet", d);
        }

        static AudioClip Pad()
        {
            // 8 s exactos: todas las frecuencias son múltiplos de 1/8 Hz, así el bucle no salta.
            int n = Rate * 8;
            var d = new float[n];
            float[] fs = { 110f, 164.875f, 220f, 329.75f };
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)Rate;
                float s = 0f;
                for (int k = 0; k < fs.Length; k++)
                {
                    float lfo = 0.5f + 0.5f * Mathf.Sin(2f * Mathf.PI * 0.125f * (k + 1) * t + k);
                    s += Mathf.Sin(2f * Mathf.PI * fs[k] * t) * lfo;
                }
                d[i] = s * 0.12f;
            }
            return Make("ambient", d);
        }
    }
}
