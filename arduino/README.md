# Foo::Bar

TODO: Delete this and the text above, and describe your project

## Installation

Download this repo with git.  

```
$ git clone FOO_GIT_REPO_URL
```

Connect your Arduino Uno and flash it using platformio:

    $ platformio run

## Parts

* [TODO:  Add Parts](http://127.0.0.1)

## Wiring

TODO: Drop a link to a picture of your wiring here or something.  Maybe fritzing.  

## Device Operation

TODO: Explain how to use the device here

## Device Setup

On WSL, configure your embedded device to be passed through from windows to linux.  

(administrator terminal)
```ps1
# Find the device
>  usbipd list
...
1-2    10c4:abcd  CP2102 USB to UART Bridge Controller

# register the device as "shareable" to WSL
>  usbipd bind --hardware-id 10c4:abcd

# Pass the device through to WSL, if unplugged and re-plugged, it will be passed through again
> usbipd.exe attach --wsl Ubuntu --hardware-id 10c4:abcd --auto-attach
```


