using UnityEngine;

namespace FusionCosmica
{
    /// <summary>
    /// Arranca el juego solo: al darle Play en cualquier escena, si no hay un GameManager, lo crea.
    /// </summary>
    public static class GameBootstrap
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (GameManager.I != null) return;
            new GameObject("Fusión Cósmica").AddComponent<GameManager>();
        }
    }
}
