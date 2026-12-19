// Gives a headless Wayland compositor's seat a keyboard and then idles, so the compositor has
// something to give keyboard focus to windows with. On Wayland a window is only active (and a page
// only reports document.hasFocus() true) while it holds keyboard focus, and a headless sway has no
// input devices. The keyboard is virtual (zwp_virtual_keyboard_v1): it never sends a key.
//   vkbd        runs until killed, on $WAYLAND_DISPLAY
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>
#include <wayland-client.h>
#include "virtual-keyboard-unstable-v1-client-protocol.h"

static struct wl_seat *seat;
static struct zwp_virtual_keyboard_manager_v1 *manager;

static void global(void *data, struct wl_registry *r, uint32_t name, const char *iface, uint32_t version) {
  if (!strcmp(iface, wl_seat_interface.name) && !seat)
    seat = wl_registry_bind(r, name, &wl_seat_interface, 1);
  else if (!strcmp(iface, zwp_virtual_keyboard_manager_v1_interface.name))
    manager = wl_registry_bind(r, name, &zwp_virtual_keyboard_manager_v1_interface, 1);
}
static void global_remove(void *data, struct wl_registry *r, uint32_t name) {}
static const struct wl_registry_listener registry_listener = { global, global_remove };

int main(void) {
  struct wl_display *display = wl_display_connect(NULL);
  if (!display) { fprintf(stderr, "vkbd: no Wayland display\n"); return 1; }
  struct wl_registry *registry = wl_display_get_registry(display);
  wl_registry_add_listener(registry, &registry_listener, NULL);
  wl_display_roundtrip(display);
  if (!seat || !manager) { fprintf(stderr, "vkbd: the compositor offers no seat or no virtual keyboards\n"); return 1; }

  // A US keymap the compositor compiles from the system's xkb data.
  const char *keymap = "xkb_keymap {\n"
                       "  xkb_keycodes { include \"evdev+aliases(qwerty)\" };\n"
                       "  xkb_types { include \"complete\" };\n"
                       "  xkb_compat { include \"complete\" };\n"
                       "  xkb_symbols { include \"pc+us+inet(evdev)\" };\n"
                       "};\n";
  size_t size = strlen(keymap) + 1;
  int fd = memfd_create("vkbd-keymap", MFD_CLOEXEC);
  if (fd < 0 || ftruncate(fd, size) < 0) { perror("vkbd: keymap"); return 1; }
  char *map = mmap(NULL, size, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
  if (map == MAP_FAILED) { perror("vkbd: mmap"); return 1; }
  memcpy(map, keymap, size);
  munmap(map, size);

  struct zwp_virtual_keyboard_v1 *kbd = zwp_virtual_keyboard_manager_v1_create_virtual_keyboard(manager, seat);
  zwp_virtual_keyboard_v1_keymap(kbd, WL_KEYBOARD_KEYMAP_FORMAT_XKB_V1, fd, size);
  wl_display_roundtrip(display);
  close(fd);
  fprintf(stderr, "vkbd: keyboard added\n");
  while (wl_display_dispatch(display) != -1) {}
  return 0;
}
