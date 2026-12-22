# Selenium's official standalone Chrome image (Chrome under Xvfb, driven through the grid on :4444),
# with a Selenium client inside the container that opens the test page once the grid is up. Run it
# as Selenium's docs say: --shm-size 2g.
FROM selenium/standalone-chrome:latest
USER root
RUN pip install --break-system-packages -q selenium
COPY open.py start.sh /fp/
RUN chmod +x /fp/start.sh
USER 1200
ENTRYPOINT ["/fp/start.sh"]
