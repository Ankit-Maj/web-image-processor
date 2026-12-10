FROM jasonrivers/nagios:latest

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    jq \
    bc \
  && rm -rf /var/lib/apt/lists/*

COPY scripts/check_memory.sh /opt/nagios/libexec/check_memory.sh
COPY scripts/check_backend_health.sh /opt/nagios/libexec/check_backend_health.sh
RUN chmod +x /opt/nagios/libexec/check_memory.sh /opt/nagios/libexec/check_backend_health.sh

COPY conf.d/imageforge.cfg /opt/nagios/etc/objects/imageforge.cfg

RUN echo "cfg_file=/opt/nagios/etc/objects/imageforge.cfg" >> /opt/nagios/etc/nagios.cfg
