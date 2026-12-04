Do not point several worktrees at a shared CARGO_TARGET_DIR, because Cargo's build lock would serialize their parallel builds.
