#!/bin/bash
# Download MTSAT-2 gridded IR (Chiba University CEReS, free anonymous FTP) for src/heat-2014.js and src/visibility-2014.js.
# Night N = the date of the 00 UTC part. Scans that reach the 7th arc: N-1 23:32 (full disc), N 00:14 (southern half
# disc), 00:32 and 01:32 (full discs). hh:01 and 23:14 files are northern half discs, and there is no 01:14 file.
# Plus 8 March 03:32-08:32 (full discs and the 05:14/06:14 southern halves) for the visibility test.
# usage (repo root): bash tools/mtsat2-dl.sh   -> data/mtsat2/raw (git-ignored, ~1.3 GB)
B=ftp://mtsat-1r.cr.chiba-u.ac.jp/pub/MTSAT-2/gridded_V2.0
OUT=data/mtsat2/raw
mkdir -p $OUT
get() { # $1 = YYYYMMDDhhmm
  f=$1.ir.tar.bz2; m=${1:0:6}
  if [ -s $OUT/$f ]; then return; fi
  for try in 1 2 3; do
    curl -s -m 900 -o $OUT/$f.part "$B/$m/$f" && mv $OUT/$f.part $OUT/$f && echo "ok $f" && return
    sleep 5
  done
  rm -f $OUT/$f.part; echo "MISSING $f"
}
for N in 20140301 20140302 20140303 20140304 20140305 20140306 20140308 20140309 20140310 20140311 20140312 20140313 20140314 20140315; do
  P=$(node -e "const d=new Date(Date.UTC(${N:0:4},${N:4:2}-1,${N:6:2}-1));console.log(d.toISOString().slice(0,10).replace(/-/g,''))")
  for t in ${P}2332 ${N}0014 ${N}0032 ${N}0132; do get $t; done
done
for t in 201403080332 201403080432 201403080514 201403080532 201403080614 201403080632 201403080732 201403080832; do get $t; done
echo DONE
