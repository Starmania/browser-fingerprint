# undetected-chromedriver's own Docker Hub image, as published (December 2022: Chrome 108,
# undetected-chromedriver 3.2.0), running a script in place of its demo through its entry point.
# One change: the entry point's fixed display :1 becomes :99. With --network host, X's abstract
# sockets are shared with the host, which may have a display :1 already. Xvfb's own settings stay.
FROM ultrafunk/undetected-chromedriver:latest
RUN sed -i 's/^\(\s*\)export DISPLAY=:1$/\1export DISPLAY=:99/' /entrypoint.sh && grep -q 'DISPLAY=:99' /entrypoint.sh
COPY open.py /fp/open.py
CMD ["python3", "/fp/open.py"]
