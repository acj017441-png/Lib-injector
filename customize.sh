#!/system/bin/sh
SKIPUNZIP=0

ui_print "- Setting up Lib Injector..."

mkdir -p $MODPATH/libs
chmod 755 $MODPATH/libs

if [ ! -f $MODPATH/config.txt ]; then
    echo "" > $MODPATH/config.txt
fi
if [ ! -f $MODPATH/target.txt ]; then
    echo "" > $MODPATH/target.txt
fi
chmod 644 $MODPATH/config.txt
chmod 644 $MODPATH/target.txt

ui_print "- Done. Reboot required."