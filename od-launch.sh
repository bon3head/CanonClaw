#!/bin/bash
# Shortcut to launch Open Design with correct Node 24 environment
export PATH="/home/linuxbrew/.linuxbrew/opt/node@24/bin:$PATH"
cd /var/home/justin/PROJECTS/_TOOLS/open-design && pnpm tools-dev run web
