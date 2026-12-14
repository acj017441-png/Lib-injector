#!/system/bin/sh
MODDIR=${0%/*}
mkdir -p $MODDIR/libs
chmod 755 $MODDIR/libs

[ ! -f $MODDIR/config.txt ] && touch $MODDIR/config.txt
[ ! -f $MODDIR/target.txt ] && touch $MODDIR/target.txt

chmod 644 $MODDIR/config.txt
chmod 644 $MODDIR/target.txt