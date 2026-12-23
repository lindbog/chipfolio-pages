const sections=[[0, "数字与嵌入式"], [3, "信号与接口"], [7, "元件与机电"]];
const categories=[
  {name:"微控制器 MCU",icon:"cpu",groups:{
    "STM32F4":["fee1cea4023e"],
    "STM32H7":["9c74d2015445", "52b8ca3afad6", "73cc774fce70", "9b27d1d993a8", "8ed8d96bcbf3", "ab375583aee3", "3d18f8493510", "bc9f4f170454", "0b267b6453ee", "78db11f2beb5", "49f65ebac87d"],
    "选型与烧录":["b51c3ef720ad", "4f1502261282", "20ab8c2d8180"],
  }},
  {name:"可编程逻辑 FPGA",icon:"components",groups:{
    "AMD / Xilinx":["da781717b125"],
    "通用原理图":["b28d37695393"],
  }},
  {name:"存储器",icon:"database",groups:{
    "EEPROM":["c1aae41c115b"],
    "SPI Flash":["54cb85133a09"],
    "SDRAM":["3f95b7879639"],
  }},
  {name:"显示与触控",icon:"device-desktop",groups:{
    "显示模组":["90bb74c9874a", "e1b90b69909c", "360d7417438d", "35e6b19fa0c2", "9c786b678e2e", "e64556c11d12", "0c874e678425", "e57e119f8022", "3535335da05f", "e4e9a7ca0425", "95d453668b3a", "02a959462f33", "a0ce78368d6f", "961aa6bf9725", "140566617f76", "0353009cc040"],
    "显示驱动":["863de9d483c9", "70854542cfd1", "ad333b23737a", "4d6761ec9ab6", "fddb7030f12c", "0631e13953ae", "cd239d4f5347", "8386d92016d1", "17e65c81ce24", "0df0f1d05dee"],
    "触控芯片":["5a1764aa8381", "9a99b440bb07", "4ea126fcc63e", "a7ec9ea0230c", "65175828ac26", "81bbbb9a0e76", "d1e5b54943d7", "b06abc084632", "9e8d2d04f506"],
  }},
  {name:"传感与成像",icon:"camera",groups:{
    "摄像头":["75d5e73423b7", "530f83d23790", "14be0ca766df", "775125e72176", "c314bd8cbae3", "d8025192dc9f", "e79e307dca55", "e56d82e2de1a", "bd314c99fa80", "d709bdf8dc26", "d7a6005bb388", "7f0d2ed8ecbf", "e6e222d18126"],
    "图像传感器":["66c734e83c79"],
    "光电传感器":["d7076acabbe5", "27bfd3eb48b7"],
    "声音传感器":["de979167a1f6"],
    "红外感应":["360363364be2"],
  }},
  {name:"模拟与电源",icon:"wave-sine",groups:{
    "电源管理":["82c82caa9e54", "97c13356307f", "64b201999986", "d97a49f67081"],
    "运算放大器":["36114c412810", "c3711d6ab871"],
    "比较器":["3843552db796", "2275be7eb26a"],
    "模数转换器":["15f61aa5caeb"],
    "LED 驱动":["9b7976f19ba4"],
  }},
  {name:"音频与通信",icon:"headphones",groups:{
    "音频功放":["1456853c4812"],
    "音频 DAC":["04ef340014b8"],
    "FM 收音机":["af7b11c9cf9e", "5ec59afd1f3c", "6d3b5113a396"],
    "USB 转串口":["f6f08def2c9f"],
  }},
  {name:"基础元件",icon:"radar",groups:{
    "晶振":["db181540efe5"],
    "发光二极管":["23f81c2c46e1"],
    "三极管":["b5c3b5268746"],
  }},
  {name:"机电器件",icon:"settings-2",groups:{
    "步进电机":["ed6a9afc9022"],
    "电磁铁":["975421ecfc7c"],
  }},
];

const classification=new Map();
for(const {name,groups} of categories){
  for(const [group,ids] of Object.entries(groups)){
    for(const id of ids)classification.set(id,{c:name,group});
  }
}
function classify(d,id){
  if(!d.part)return classification.get(id)||{c:d.c,group:d.c};
  if(d.group.startsWith('STM32'))return {c:categories[0].name,group:d.group};
  return {c:categories[1].name,group:d.group.replace(' FPGA','')};
}
