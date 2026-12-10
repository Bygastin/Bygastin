using UnityEngine;
#if !ENABLE_LEGACY_INPUT_MANAGER && ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace FusionCosmica
{
    /// <summary>
    /// Entrada unificada: funciona con el Input Manager clásico o con el Input System nuevo
    /// (lo que tenga activado el proyecto). Mouse, toque y teclado.
    /// </summary>
    public static class InputBridge
    {
#if ENABLE_LEGACY_INPUT_MANAGER || !ENABLE_INPUT_SYSTEM
        public static bool PointerDown() { return Input.GetMouseButtonDown(0); }
        public static bool PointerUp() { return Input.GetMouseButtonUp(0); }
        public static bool PointerHeld() { return Input.GetMouseButton(0); }
        public static Vector2 PointerPosition() { return Input.mousePosition; }
        public static bool PointerMovedThisFrame()
        {
            return Input.GetAxisRaw("Mouse X") != 0f || Input.GetAxisRaw("Mouse Y") != 0f || Input.touchCount > 0;
        }
        public static float KeyAxis()
        {
            float a = 0f;
            if (Input.GetKey(KeyCode.LeftArrow) || Input.GetKey(KeyCode.A)) a -= 1f;
            if (Input.GetKey(KeyCode.RightArrow) || Input.GetKey(KeyCode.D)) a += 1f;
            return a;
        }
        public static bool DropKey() { return Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.Return); }
        public static bool RestartKey() { return Input.GetKeyDown(KeyCode.R); }
        public static bool MuteKey() { return Input.GetKeyDown(KeyCode.M); }
#else
        public static bool PointerDown() { var p = Pointer.current; return p != null && p.press.wasPressedThisFrame; }
        public static bool PointerUp() { var p = Pointer.current; return p != null && p.press.wasReleasedThisFrame; }
        public static bool PointerHeld() { var p = Pointer.current; return p != null && p.press.isPressed; }
        public static Vector2 PointerPosition() { var p = Pointer.current; return p != null ? p.position.ReadValue() : Vector2.zero; }
        public static bool PointerMovedThisFrame()
        {
            var p = Pointer.current;
            return p != null && (p.delta.ReadValue().sqrMagnitude > 0f || p.press.isPressed);
        }
        public static float KeyAxis()
        {
            var k = Keyboard.current;
            if (k == null) return 0f;
            float a = 0f;
            if (k.leftArrowKey.isPressed || k.aKey.isPressed) a -= 1f;
            if (k.rightArrowKey.isPressed || k.dKey.isPressed) a += 1f;
            return a;
        }
        public static bool DropKey()
        {
            var k = Keyboard.current;
            return k != null && (k.spaceKey.wasPressedThisFrame || k.enterKey.wasPressedThisFrame);
        }
        public static bool RestartKey() { var k = Keyboard.current; return k != null && k.rKey.wasPressedThisFrame; }
        public static bool MuteKey() { var k = Keyboard.current; return k != null && k.mKey.wasPressedThisFrame; }
#endif
    }
}
