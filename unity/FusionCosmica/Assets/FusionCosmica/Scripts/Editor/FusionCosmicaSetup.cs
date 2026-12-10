using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace FusionCosmica.EditorTools
{
    /// <summary>
    /// Crea la escena principal y la agrega a Build Settings, para poder compilar el juego.
    /// Se ejecuta sola la primera vez (si no hay escenas en Build Settings) y también desde el menú.
    /// </summary>
    [InitializeOnLoad]
    public static class FusionCosmicaSetup
    {
        const string ScenePath = "Assets/FusionCosmica/Scenes/Main.unity";

        static FusionCosmicaSetup()
        {
            EditorApplication.delayCall += () =>
            {
                if (EditorBuildSettings.scenes.Length == 0 && !System.IO.File.Exists(ScenePath))
                    CreateScene(false);
            };
        }

        [MenuItem("Fusión Cósmica/Crear escena principal")]
        static void CreateFromMenu() { CreateScene(true); }

        static void CreateScene(bool open)
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode) return;
            System.IO.Directory.CreateDirectory("Assets/FusionCosmica/Scenes");

            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Additive);
            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.orthographic = true;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.043f, 0.031f, 0.125f);
            camGo.transform.position = new Vector3(0f, -0.35f, -10f);
            camGo.AddComponent<AudioListener>();
            var game = new GameObject("Fusión Cósmica");
            game.AddComponent<FusionCosmica.GameManager>();
            SceneManager.MoveGameObjectToScene(camGo, scene);
            SceneManager.MoveGameObjectToScene(game, scene);

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorSceneManager.CloseScene(scene, true);
            AssetDatabase.Refresh();

            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };

            Scene active = SceneManager.GetActiveScene();
            bool activeIsEmpty = string.IsNullOrEmpty(active.path) && !active.isDirty;
            if (open || activeIsEmpty)
            {
                if (!active.isDirty || EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                    EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            }
            Debug.Log("Fusión Cósmica: escena creada en " + ScenePath + " y agregada a Build Settings.");
        }
    }
}
