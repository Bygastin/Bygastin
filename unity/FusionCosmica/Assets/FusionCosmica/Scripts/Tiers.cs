using UnityEngine;

namespace FusionCosmica
{
    /// <summary>Cadena de evolución: dos cuerpos iguales se fusionan en el siguiente.</summary>
    public static class Tiers
    {
        public const int Count = 11;
        public const int BlackHole = Count - 1;
        public const int CometTier = -1;

        public enum Style { Dust, Rock, Moon, Mars, Ocean, Ringed, Gas, RedDwarf, Star, BlackHole, Comet }

        public static readonly string[] Names =
        {
            "Polvo estelar", "Meteorito", "Asteroide", "Luna", "Planeta rojo", "Planeta océano",
            "Planeta anillado", "Gigante gaseoso", "Enana roja", "Estrella", "Agujero negro"
        };

        public static readonly float[] Radius =
        {
            0.27f, 0.35f, 0.45f, 0.56f, 0.69f, 0.83f, 0.97f, 1.13f, 1.30f, 1.48f, 1.10f
        };

        public static readonly Style[] Styles =
        {
            Style.Dust, Style.Rock, Style.Rock, Style.Moon, Style.Mars, Style.Ocean,
            Style.Ringed, Style.Gas, Style.RedDwarf, Style.Star, Style.BlackHole
        };

        // Color principal y secundario de cada cuerpo.
        public static readonly Color[] BaseColor =
        {
            Hex(0xC9B8FF), Hex(0x8A5A3C), Hex(0x8E8E9E), Hex(0xD9DCE6), Hex(0xE0613A), Hex(0x2F7DE1),
            Hex(0xE8CF95), Hex(0xF0954A), Hex(0xFF5A3D), Hex(0xFFE37A), Hex(0x12081F)
        };

        public static readonly Color[] AccentColor =
        {
            Hex(0xFFFFFF), Hex(0x5A3622), Hex(0x5F5F70), Hex(0x9EA3B5), Hex(0x9C3420), Hex(0x4CC26A),
            Hex(0xB98A54), Hex(0xC4552A), Hex(0xFFB347), Hex(0xFFFFFF), Hex(0xB15CFF)
        };

        public static readonly Color CometColor = Hex(0x7FE7FF);

        /// <summary>Puntos al crear un cuerpo de este nivel (crece como número triangular).</summary>
        public static int Points(int tier)
        {
            int t = tier + 1;
            return t * (t + 1) / 2 * 10;
        }

        public static float RadiusOf(int tier)
        {
            return tier < 0 ? 0.40f : Radius[tier];
        }

        public static Color Hex(int rgb)
        {
            return new Color(((rgb >> 16) & 0xFF) / 255f, ((rgb >> 8) & 0xFF) / 255f, (rgb & 0xFF) / 255f, 1f);
        }
    }
}
