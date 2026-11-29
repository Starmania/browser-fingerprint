# The zendriver-docker template's app/main.py, opening the test page instead of example.com. The
# browser is started exactly as the template starts it.
import asyncio
import os

import zendriver as zd


async def main() -> None:
    browser = await zd.start(
        # use wayland for rendering instead of default X11 backend
        browser_args=["--enable-features=UseOzonePlatform", "--ozone-platform=wayland"],
    )
    await browser.get(os.environ["FP_URL"])
    await asyncio.Future()  # wait forever


if __name__ == "__main__":
    asyncio.run(main())
