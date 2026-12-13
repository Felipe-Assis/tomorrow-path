// Origem: design-system/tomorrow-path/ui-kit.html (<defs> da casca, MASTER §5.1), 26/10/2026.
// Só os símbolos que a casca e os estados usam; um ícone novo entra copiado de lá ou de assets/icons/.
const SYMBOLS = [
  "<symbol id=\"tp-simbolo\" viewBox=\"0 0 128 128\"><g fill=\"none\" stroke=\"currentColor\"><path d=\"M32 104V54a32 32 0 0 1 64 0v50\" stroke-width=\"12\" stroke-linejoin=\"round\"/><path d=\"M20 104h88\" stroke-width=\"10\" stroke-linecap=\"round\"/><path d=\"M36 78C50 72 70 76 92 86V104H36Z M58 104C57 94 50 86 48 76H52C56 87 68 96 82 104Z\" fill=\"currentColor\" fill-rule=\"evenodd\" stroke=\"none\"/><path d=\"M66 78a11 11 0 0 1 22 0z\" fill=\"currentColor\" stroke=\"none\"/></g></symbol>",
  "<symbol id=\"logo-horizontal\" viewBox=\"3 4 634.8 117\"><g fill=\"none\" stroke=\"currentColor\"><path d=\"M32 104V54a32 32 0 0 1 64 0v50\" stroke-width=\"12\" stroke-linejoin=\"round\"/><path d=\"M20 104h88\" stroke-width=\"10\" stroke-linecap=\"round\"/><path d=\"M36 78C50 72 70 76 92 86V104H36Z M58 104C57 94 50 86 48 76H52C56 87 68 96 82 104Z\" fill=\"currentColor\" fill-rule=\"evenodd\" stroke=\"none\"/><path d=\"M66 78a11 11 0 0 1 22 0z\" fill=\"currentColor\" stroke=\"none\"/></g><path transform=\"translate(137.5 109) scale(0.03731)\" fill=\"currentColor\" d=\"M572.9 -1317.7H799V-88.1L959.6 -37.2V0H412.3V-37.2L572.9 -88.1ZM1222.4 -1278.8H144.1L251.7 -1302.1L83.6 -968.2L39.3 -977.3L87.8 -1441.2H109.7L265.2 -1351.3L167.5 -1370H1199.1L1108.8 -1351.3L1264.3 -1441.2H1286.2L1334.7 -977.3L1290.4 -968.2L1122.3 -1302.1Z M1713.3 -51.3Q1787.1 -51.3 1841.4 -91.7Q1895.6 -132.1 1925.2 -216.6Q1954.8 -301.1 1954.8 -432.9Q1954.8 -573.1 1925.7 -668.2Q1896.7 -763.3 1841.8 -812Q1787 -860.7 1708.7 -860.7Q1635 -860.7 1580.7 -820.3Q1526.5 -779.9 1496.8 -695.4Q1467.2 -610.9 1467.2 -479.1Q1467.2 -339.7 1496.2 -244.1Q1525.2 -148.6 1580.4 -99.9Q1635.5 -51.3 1713.3 -51.3ZM1706 22Q1571.2 22 1467.5 -37.8Q1363.8 -97.6 1305.4 -203.9Q1246.9 -310.2 1246.9 -448.5Q1246.9 -590.2 1308.4 -699.8Q1369.9 -809.4 1475.8 -871.7Q1581.8 -934 1716 -934Q1852.5 -934 1955.7 -874.2Q2058.9 -814.5 2117 -708.6Q2175.1 -602.7 2175.1 -463.5Q2175.1 -321.9 2113.3 -212.2Q2051.5 -102.5 1945.4 -40.3Q1839.3 22 1706 22Z M2642.2 -741.8V-76.5L2771.1 -34.7V0H2300.6V-34.7L2439.7 -78V-721.3Q2422.1 -739.9 2391.2 -759.2Q2360.2 -778.5 2298.9 -806.5V-832.5L2598.4 -936.9H2617.7ZM3207.4 -663.2V-76.5L3335.9 -34.7V0H2875.7V-34.7L3005 -76.5V-617.7Q3005 -670.8 2984.5 -705.3Q2964.1 -739.9 2925.4 -757Q2886.8 -774.1 2831.9 -774.1Q2768.7 -774.1 2710.2 -753.2Q2651.7 -732.4 2620.2 -701.2L2591.9 -735.1Q2652.1 -794.3 2700.5 -832.8Q2748.9 -871.4 2791.7 -893.3Q2834.5 -915.2 2876.6 -924.3Q2918.7 -933.3 2966 -933.3Q3051.3 -933.3 3104.5 -899.1Q3157.7 -864.9 3182.5 -804.2Q3207.4 -743.4 3207.4 -663.2ZM3772.7 -631.7V-78L3913.1 -34.7V0H3441.2V-34.7L3570.3 -76.5V-617.7Q3570.3 -671.3 3549.9 -705.6Q3529.4 -739.9 3490.8 -757Q3452.1 -774.1 3397.3 -774.1Q3334 -774.1 3275.5 -753.2Q3217 -732.4 3185.5 -701.2L3157.3 -735.1Q3217.5 -794.3 3265.8 -832.8Q3314.2 -871.4 3357 -893.3Q3399.8 -915.2 3441.9 -924.3Q3484.1 -933.3 3531.3 -933.3Q3657.9 -933.3 3715.3 -856.9Q3772.7 -780.5 3772.7 -631.7Z M4477.3 -51.3Q4551.1 -51.3 4605.4 -91.7Q4659.6 -132.1 4689.2 -216.6Q4718.8 -301.1 4718.8 -432.9Q4718.8 -573.1 4689.7 -668.2Q4660.7 -763.3 4605.8 -812Q4551 -860.7 4472.7 -860.7Q4399 -860.7 4344.7 -820.3Q4290.5 -779.9 4260.8 -695.4Q4231.2 -610.9 4231.2 -479.1Q4231.2 -339.7 4260.2 -244.1Q4289.2 -148.6 4344.4 -99.9Q4399.5 -51.3 4477.3 -51.3ZM4470 22Q4335.2 22 4231.5 -37.8Q4127.8 -97.6 4069.4 -203.9Q4010.9 -310.2 4010.9 -448.5Q4010.9 -590.2 4072.4 -699.8Q4133.9 -809.4 4239.8 -871.7Q4345.8 -934 4480 -934Q4616.5 -934 4719.7 -874.2Q4822.9 -814.5 4881 -708.6Q4939.1 -602.7 4939.1 -463.5Q4939.1 -321.9 4877.3 -212.2Q4815.5 -102.5 4709.4 -40.3Q4603.3 22 4470 22Z M5704.4 -927.7Q5757 -927.7 5782.5 -900Q5807.9 -872.3 5807.9 -828.3Q5807.9 -773.5 5773.2 -741.1Q5738.5 -708.7 5685.6 -708.7Q5657.6 -708.7 5633.8 -716.4Q5609.9 -724.2 5585.2 -731.7Q5560.4 -739.2 5529.3 -739.2Q5504.3 -739.2 5478.4 -732Q5452.4 -724.7 5427.7 -711.4Q5403 -698 5381.2 -679L5366.2 -720.7Q5430.2 -780.8 5480.5 -820.6Q5530.7 -860.4 5570.8 -884Q5610.8 -907.5 5643.5 -917.6Q5676.1 -927.7 5704.4 -927.7ZM5406.2 -744.5V-79.1L5556.6 -34.7V0H5064.6V-34.7L5203.7 -78V-721.3Q5190 -735.7 5170.7 -748.2Q5151.4 -760.7 5124.8 -775.1Q5098.3 -789.4 5063 -806.5V-832.5L5376.9 -936.9H5396.2Z M6520.4 -927.7Q6573 -927.7 6598.5 -900Q6623.9 -872.3 6623.9 -828.3Q6623.9 -773.5 6589.2 -741.1Q6554.5 -708.7 6501.6 -708.7Q6473.6 -708.7 6449.8 -716.4Q6425.9 -724.2 6401.2 -731.7Q6376.4 -739.2 6345.3 -739.2Q6320.3 -739.2 6294.4 -732Q6268.4 -724.7 6243.7 -711.4Q6219 -698 6197.2 -679L6182.2 -720.7Q6246.2 -780.8 6296.5 -820.6Q6346.7 -860.4 6386.8 -884Q6426.8 -907.5 6459.5 -917.6Q6492.1 -927.7 6520.4 -927.7ZM6222.2 -744.5V-79.1L6372.6 -34.7V0H5880.6V-34.7L6019.7 -78V-721.3Q6006 -735.7 5986.7 -748.2Q5967.4 -760.7 5940.8 -775.1Q5914.3 -789.4 5879 -806.5V-832.5L6192.9 -936.9H6212.2Z M7150.3 -51.3Q7224.1 -51.3 7278.4 -91.7Q7332.6 -132.1 7362.2 -216.6Q7391.8 -301.1 7391.8 -432.9Q7391.8 -573.1 7362.7 -668.2Q7333.7 -763.3 7278.8 -812Q7224 -860.7 7145.7 -860.7Q7072 -860.7 7017.7 -820.3Q6963.5 -779.9 6933.8 -695.4Q6904.2 -610.9 6904.2 -479.1Q6904.2 -339.7 6933.2 -244.1Q6962.2 -148.6 7017.4 -99.9Q7072.5 -51.3 7150.3 -51.3ZM7143 22Q7008.2 22 6904.5 -37.8Q6800.8 -97.6 6742.4 -203.9Q6683.9 -310.2 6683.9 -448.5Q6683.9 -590.2 6745.4 -699.8Q6806.9 -809.4 6912.8 -871.7Q7018.8 -934 7153 -934Q7289.5 -934 7392.7 -874.2Q7495.9 -814.5 7554 -708.6Q7612.1 -602.7 7612.1 -463.5Q7612.1 -321.9 7550.3 -212.2Q7488.5 -102.5 7382.4 -40.3Q7276.3 22 7143 22Z M8955.7 -837.9 8826.8 -871.8V-912H9155.6V-871.8L9045.4 -837.6L8782.7 17.6H8697.9L8380.5 -712.3L8431.9 -721.5L8132.1 17.6H8047.4L7771.1 -827.2L7649.1 -872.3V-912H8111.7V-871.8L7983.1 -832.9L8184 -192.2L8138.7 -176.5L8426.9 -930.7H8506.9L8821.5 -196.1L8775.1 -176.3Z M10073.8 -982.7Q10073.8 -1077.5 10034.5 -1143.7Q9995.2 -1209.9 9906.1 -1244.3Q9817 -1278.8 9665.9 -1278.8H9394.3L9402.7 -1370H9792.3Q9975.5 -1370 10087.9 -1319.8Q10200.2 -1269.6 10252 -1184.1Q10303.7 -1098.7 10303.7 -993.1Q10303.7 -885.1 10250.4 -794.4Q10197 -703.7 10084.2 -649.5Q9971.5 -595.3 9792.3 -595.3H9402.7L9394.3 -686.5H9764.3Q9853.5 -686.5 9923.4 -720.2Q9993.3 -753.9 10033.5 -819.9Q10073.8 -885.9 10073.8 -982.7ZM9556.5 -1370V-87.6L9716.5 -37.2V0H9170.5V-37.2L9330.4 -87.6V-1282.7L9170.5 -1332.7V-1370Z M10932.9 -582.1 10943.7 -516.7Q10830.9 -487 10760 -457.7Q10689.1 -428.4 10650.5 -397.8Q10611.8 -367.2 10597.1 -332.9Q10582.3 -298.5 10582.3 -257.3Q10582.3 -184.7 10621.6 -148.3Q10660.8 -111.9 10718.7 -111.9Q10763.7 -111.9 10799.4 -133.2Q10835.1 -154.4 10856.1 -191.4Q10877.1 -228.3 10877.1 -275.5V-674.3Q10877.1 -751.3 10837.4 -795.1Q10797.7 -838.8 10711.2 -838.8Q10675.5 -838.8 10635.9 -831.1Q10596.2 -823.3 10564.7 -808.3L10611.8 -858.8Q10607.5 -818.5 10601.2 -784.4Q10594.8 -750.2 10586.5 -725.5Q10578.3 -700.8 10566.5 -687.4Q10551.2 -669.9 10524.8 -660.3Q10498.3 -650.7 10470.1 -650.7Q10433.2 -650.7 10412.5 -665.9Q10391.8 -681.1 10391.8 -707.6Q10391.8 -744.9 10427.6 -783.8Q10463.4 -822.7 10522.4 -855.7Q10581.3 -888.7 10653 -909Q10724.7 -929.2 10796.9 -929.2Q10900.4 -929.2 10962.6 -898.2Q11024.7 -867.2 11052.2 -809.7Q11079.7 -752.2 11079.7 -672.4V-181.2Q11079.7 -151.5 11088.5 -132.4Q11097.3 -113.3 11114.2 -103.9Q11131 -94.5 11154.9 -94.5Q11179.9 -94.5 11207 -103.3Q11234.1 -112 11261.4 -129.1V-83.5Q11206.8 -25.9 11153.4 -2.5Q11100.1 20.9 11048.7 20.9Q10991 20.9 10953.8 -3.4Q10916.6 -27.7 10898.7 -73.7Q10880.9 -119.7 10879.5 -183.5L10886.3 -187.8Q10870.5 -123.9 10833.6 -76.8Q10796.7 -29.7 10745.3 -4Q10693.9 21.8 10633.5 21.8Q10521.9 21.8 10451 -38.3Q10380 -98.4 10380 -212.1Q10380 -270.8 10402.4 -318.1Q10424.8 -365.3 10484.1 -407.5Q10543.4 -449.7 10652.2 -491.9Q10760.9 -534.1 10932.9 -582.1Z M11617.9 -257.4Q11617.9 -191.5 11659.7 -157.9Q11701.5 -124.2 11777.1 -124.2Q11815.7 -124.2 11860.1 -131.7Q11904.5 -139.3 11959.1 -155.5V-110.5Q11886.1 -60.2 11833 -31.7Q11780 -3.2 11738.2 8.5Q11696.4 20.1 11655.7 20.1Q11585.8 20.1 11531.7 -6.2Q11477.6 -32.5 11446.6 -86.9Q11415.7 -141.4 11415.7 -225V-763.9L11293.7 -849.7V-872.2Q11313.3 -885.7 11338.6 -902.7Q11363.9 -919.7 11393.3 -939.5Q11422.7 -959.3 11454.6 -981Q11486.5 -1002.7 11519.7 -1025.1Q11552.9 -1047.5 11585.5 -1069.9H11617.9V-882.2ZM11540.3 -802.1V-912H11928.3L11911.1 -802.1Z M12606.4 -34.7 12743.3 -76.5V-602.7Q12743.3 -657.9 12722.3 -695.8Q12701.3 -733.8 12659.5 -753.3Q12617.6 -772.9 12554.6 -772.9Q12482.5 -772.9 12419.8 -749.3Q12357 -725.8 12323.1 -693.5L12293.2 -723.6Q12356.6 -786.1 12408.1 -827Q12459.5 -867.9 12504.7 -891.1Q12549.9 -914.3 12594.9 -923.8Q12639.8 -933.3 12690.1 -933.3Q12821.1 -933.3 12883.5 -855Q12945.8 -776.7 12945.8 -610.3V-78L13086.1 -34.7V0H12606.4ZM12482.9 0H12001.3V-34.7L12140.4 -78V-1227.2Q12126.9 -1241.4 12105.2 -1256.9Q12083.5 -1272.4 12053.3 -1289.7Q12023 -1306.9 11984 -1325.7V-1350.9L12332.5 -1442.7H12351.2L12342.9 -1144V-77.8L12482.9 -34.7Z\"/></symbol>",
  // Ícones irmãos das salas (assets/brand/familia, 20/11/2026): a mesma porta do tp-simbolo com o
  // conteúdo de cada sala. Ficam nos cards de Salas e em Ajustes, sempre ao lado do nome escrito.
  "<symbol id=\"rr-simbolo\" viewBox=\"0 0 128 128\"><g fill=\"none\" stroke=\"currentColor\"><path d=\"M32 104V54a32 32 0 0 1 64 0v50\" stroke-width=\"12\" stroke-linejoin=\"round\"/><path d=\"M20 104h88\" stroke-width=\"10\" stroke-linecap=\"round\"/></g><g fill=\"currentColor\" stroke=\"none\"><path d=\"M41 99V52h10v47Z M41 58h10v3.5H41Z M55 99V61h10v38Z M55 67h10v3.5H55Z\" fill-rule=\"evenodd\"/><path d=\"M79.04 99 69.38 96.42 78.96 60.68 88.62 63.26Z\"/></g></symbol>",
  "<symbol id=\"gr-simbolo\" viewBox=\"0 0 128 128\"><g fill=\"none\" stroke=\"currentColor\"><path d=\"M32 104V54a32 32 0 0 1 64 0v50\" stroke-width=\"12\" stroke-linejoin=\"round\"/><path d=\"M20 104h88\" stroke-width=\"10\" stroke-linecap=\"round\"/></g><g fill=\"currentColor\" stroke=\"none\"><path d=\"M41 75h10V65h10v10h10v10H61v10H51V85H41Z\"/><circle cx=\"79.5\" cy=\"72\" r=\"5.5\"/><circle cx=\"80.5\" cy=\"88\" r=\"5.5\"/></g></symbol>",
  "<symbol id=\"i-hoje\" viewBox=\"0 0 24 24\"><path d=\"M3 19h18M7 15a5 5 0 0 1 10 0M12 3v2M4 6l1 1M20 6l-1 1\"/></symbol>",
  "<symbol id=\"i-semana\" viewBox=\"0 0 24 24\"><path d=\"M2 19V9a2 2 0 0 1 4 0v10M10 19V9a2 2 0 0 1 4 0v10M18 19V9a2 2 0 0 1 4 0v10M2 19h20\"/></symbol>",
  "<symbol id=\"i-ano\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"3\" width=\"15\" height=\"18\" rx=\"2\"/><path d=\"M9 3v18M13 8h3M13 12h3\"/></symbol>",
  "<symbol id=\"i-mes\" viewBox=\"0 0 24 24\"><rect x=\"4\" y=\"5\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M8 3v4M16 3v4M4 11h16M8 16h4\"/></symbol>",
  "<symbol id=\"i-dinheiro\" viewBox=\"0 0 24 24\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><path d=\"M8 8h8M8 12h8M8 16h4\"/></symbol>",
  "<symbol id=\"i-tempo\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></symbol>",
  "<symbol id=\"i-metas\" viewBox=\"0 0 24 24\"><path d=\"M3 21c5-1 9-3 13-8M16 13V3h5l-1.5 2.5L21 8h-5\"/></symbol>",
  "<symbol id=\"i-salas\" viewBox=\"0 0 24 24\"><path d=\"M6 20V9a6 6 0 0 1 12 0v11M3 20h18\"/></symbol>",
  "<symbol id=\"i-ajustes\" viewBox=\"0 0 24 24\"><path d=\"M4 7h10M18 7h2M4 17h4M12 17h8\"/><circle cx=\"16\" cy=\"7\" r=\"2\"/><circle cx=\"10\" cy=\"17\" r=\"2\"/></symbol>",
  "<symbol id=\"i-lua\" viewBox=\"0 0 24 24\"><path d=\"M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z\"/></symbol>",
  "<symbol id=\"i-erro\" viewBox=\"0 0 24 24\"><path d=\"M12 4 2.8 19.5h18.4z\"/><path d=\"M12 10v4.5M12 17v.1\"/></symbol>",
  "<symbol id=\"i-importar\" viewBox=\"0 0 24 24\"><path d=\"M4 9V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2h-6M14 3v6h6M2 16h9l-3-3M11 16l-3 3\"/></symbol>",
  "<symbol id=\"i-cal-vencimento\" viewBox=\"0 0 24 24\"><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M7 7h5\"/><circle cx=\"16\" cy=\"16\" r=\"6\"/><path d=\"M16 13v3l2 1\"/></symbol>",
  "<symbol id=\"i-cal-fatura-fecha\" viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"5\" width=\"15\" height=\"14\" rx=\"2\"/><path d=\"M2 10h15M6 15h4M22 3v18\"/></symbol>",
  "<symbol id=\"i-entrada\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 8v8M8 12h8\"/></symbol>",
  "<symbol id=\"i-saida\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M8 12h8\"/></symbol>",
  "<symbol id=\"i-parcela\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M9 6v12M15 6v12\"/></symbol>",
  "<symbol id=\"i-estorno\" viewBox=\"0 0 24 24\"><path d=\"m9 4-5 5 5 5M4 9h10a6 6 0 0 1 0 12h-4\"/></symbol>",
  "<symbol id=\"i-cambio\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 9h8l-3-3M16 15H8l3 3\"/></symbol>",
  "<symbol id=\"i-atencao\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5v5.5M12 16.4v.1\"/></symbol>",
  "<symbol id=\"i-concluido\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"m8 12.5 2.8 2.8L16 9.5\"/></symbol>",
  "<symbol id=\"i-revisado\" viewBox=\"0 0 24 24\"><path d=\"M9 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M9 16h4m-1-9 3 3 6-6\"/></symbol>",
  "<symbol id=\"i-importado\" viewBox=\"0 0 24 24\"><path d=\"M12 3v10l-4-4M12 13l4-4M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4\"/></symbol>",
  "<symbol id=\"i-arquivo\" viewBox=\"0 0 24 24\"><path d=\"M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z\"/><path d=\"M14 3.5V8h4.5\"/></symbol>",
  "<symbol id=\"i-banco\" viewBox=\"0 0 24 24\"><path d=\"M3 9.5 12 4l9 5.5M5 10.5v7M9.5 10.5v7M14.5 10.5v7M19 10.5v7M3 20.5h18\"/></symbol>",
  "<symbol id=\"i-chevron\" viewBox=\"0 0 24 24\"><path d=\"M9 6l6 6-6 6\"/></symbol>",
  "<symbol id=\"i-copia\" viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3\"/></symbol>",
  "<symbol id=\"categoria-assinaturas\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"7\" width=\"15\" height=\"14\" rx=\"2\"/><path d=\"M7 3h12a2 2 0 0 1 2 2v11M7 12h7M7 16h4\"/></symbol>",
  "<symbol id=\"categoria-casa-manutencao\" viewBox=\"0 0 24 24\"><path d=\"M21 3a6 6 0 0 1-8 8L5 20a2 2 0 0 1-3-3l9-8a6 6 0 0 1 8-8l-4 4 4 2Z\"/></symbol>",
  "<symbol id=\"categoria-educacao\" viewBox=\"0 0 24 24\"><path d=\"m2 8 10-5 10 5-10 5ZM6 10v7c4 3 8 3 12 0v-7M22 8v8\"/></symbol>",
  "<symbol id=\"categoria-lazer\" viewBox=\"0 0 24 24\"><path d=\"M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v3M15 12v.01M15 16v3\"/></symbol>",
  "<symbol id=\"categoria-mercado\" viewBox=\"0 0 24 24\"><path d=\"m3 10 3 11h12l3-11ZM7 10l3-7M17 10l-3-7M9 14v3M15 14v3\"/></symbol>",
  "<symbol id=\"categoria-moradia\" viewBox=\"0 0 24 24\"><path d=\"M3 10 12 3l9 7M5 9v12h14V9M9 21v-7h6v7\"/></symbol>",
  "<symbol id=\"categoria-presentes\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"8\" width=\"18\" height=\"5\" rx=\"1\"/><path d=\"M5 13v8h14v-8M12 8v13M12 8C4 8 5 2 8 3c2 0 4 5 4 5s2-5 4-5c3-1 4 5-4 5Z\"/></symbol>",
  "<symbol id=\"categoria-restaurantes\" viewBox=\"0 0 24 24\"><path d=\"M4 3v5a3 3 0 0 0 6 0V3M7 3v18M20 3c-4 2-5 6-5 10h5M20 3v18\"/></symbol>",
  "<symbol id=\"categoria-saude\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M8 7V3h8v4M12 11v6M9 14h6\"/></symbol>",
  "<symbol id=\"categoria-transporte\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"3\" width=\"14\" height=\"16\" rx=\"3\"/><path d=\"M5 11h14M8 15h.01M16 15h.01M8 19v2M16 19v2\"/></symbol>",
  "<symbol id=\"categoria-viagens\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"6\" width=\"14\" height=\"14\" rx=\"2\"/><path d=\"M9 6V2h6v4M9 10v6M15 10v6M8 20v2M16 20v2\"/></symbol>",
  "<symbol id=\"categoria-roupas\" viewBox=\"0 0 24 24\"><path d=\"M8 4 3 7l2 5 3-1v9h8v-9l3 1 2-5-5-3a4 4 0 0 1-8 0Z\"/></symbol>",
  "<symbol id=\"categoria-compras\" viewBox=\"0 0 24 24\"><path d=\"M5 8h14l1 13H4ZM8.5 11V7a3.5 3.5 0 0 1 7 0v4\"/></symbol>",
  "<symbol id=\"categoria-software\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"m8 9 3 3-3 3M13 15h3\"/></symbol>",
  "<symbol id=\"categoria-internet\" viewBox=\"0 0 24 24\"><path d=\"M3 10a13 13 0 0 1 18 0M6.5 14a8 8 0 0 1 11 0M12 19v.01\"/></symbol>",
  "<symbol id=\"categoria-eletronicos\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M12 16v4M8 20h8\"/></symbol>",
  "<symbol id=\"categoria-impostos\" viewBox=\"0 0 24 24\"><path d=\"M3 9.5 12 4l9 5.5M5 10.5v7M9.5 10.5v7M14.5 10.5v7M19 10.5v7M3 20.5h18\"/></symbol>",
  "<symbol id=\"categoria-taxas\" viewBox=\"0 0 24 24\"><path d=\"M6 3v18l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V3ZM9.5 8h5M9.5 12h5\"/></symbol>",
  "<symbol id=\"categoria-animais\" viewBox=\"0 0 24 24\"><path d=\"M8 16c0-2 2-5 4-5s4 3 4 5-1 4-4 4-4-2-4-4ZM5 10v1M19 10v1M9 5v2M15 5v2\"/></symbol>",
  "<symbol id=\"categoria-cuidados\" viewBox=\"0 0 24 24\"><circle cx=\"6\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><path d=\"M20 4 8.5 15.5M14.5 14.5 20 20M8.5 8.5 12 12\"/></symbol>",
  "<symbol id=\"categoria-esportes\" viewBox=\"0 0 24 24\"><path d=\"M7 6v12M17 6v12M7 12h10M3 9.5v5M21 9.5v5\"/></symbol>",
  "<symbol id=\"categoria-identificar\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.7M12 16.6v.1\"/></symbol>",
  "<symbol id=\"i-circulo\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/></symbol>",
  // Cartões do índice de Ajustes (U-3), no mesmo traço 24 px dos ícones acima.
  "<symbol id=\"i-conexao\" viewBox=\"0 0 24 24\"><path d=\"M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4\"/></symbol>",
  "<symbol id=\"i-grafico\" viewBox=\"0 0 24 24\"><path d=\"M3 20h18M4 16l5-5 4 3 7-8\"/></symbol>",
  "<symbol id=\"i-musica\" viewBox=\"0 0 24 24\"><path d=\"M9 18V5l11-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"17\" cy=\"16\" r=\"3\"/></symbol>",
  "<symbol id=\"i-conversa\" viewBox=\"0 0 24 24\"><path d=\"M4 5h16v11H10l-6 4zM8 9h8M8 12h5\"/></symbol>",
  "<symbol id=\"i-etiqueta\" viewBox=\"0 0 24 24\"><path d=\"M3 3h8l10 10-8 8L3 11z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"/></symbol>",
  "<symbol id=\"i-faisca\" viewBox=\"0 0 24 24\"><path d=\"M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7zM19 16v4M17 18h4\"/></symbol>",
  "<symbol id=\"i-pulseira\" viewBox=\"0 0 24 24\"><rect x=\"6\" y=\"7\" width=\"12\" height=\"10\" rx=\"2\"/><path d=\"M9 7V3h6v4M9 17v4h6v-4M12 10v2l1.5 1\"/></symbol>",
  "<symbol id=\"i-info\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 11v5.5M12 7.6v.1\"/></symbol>",
  // Ações de apoio (ActionLink, U-1). O hábito é o mesmo traço de views/Ano/icons.tsx; o caminho é o
  // tp-simbolo reduzido a horizonte, sol e estrada.
  "<symbol id=\"i-tarefa\" viewBox=\"0 0 24 24\"><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"m8.5 12 2.5 2.5 4.5-5\"/></symbol>",
  "<symbol id=\"i-habito\" viewBox=\"0 0 24 24\"><path d=\"M20 8a8 8 0 0 0-14-2L3 9M3 4v5h5M4 16a8 8 0 0 0 14 2l3-3M16 15h5v5\"/></symbol>",
  "<symbol id=\"i-caminho\" viewBox=\"0 0 24 24\"><path d=\"M3 9h18M15 9a3 3 0 0 1 6 0M3 21c5-2 8-5 8-12M15 21c0-4-1-8-2-12\"/></symbol>",
  "<symbol id=\"i-area\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"6\" r=\"2.5\"/><circle cx=\"6\" cy=\"17\" r=\"2.5\"/><circle cx=\"18\" cy=\"17\" r=\"2.5\"/><path d=\"M10.8 8.2 7.2 14.8M13.2 8.2l3.6 6.6M8.5 17h7\"/></symbol>",
  // Diário: caderno aberto com uma pedra embaixo, no mesmo traço 24 px.
  "<symbol id=\"i-diario\" viewBox=\"0 0 24 24\"><path d=\"M3 4.5c3.5-1.5 6.5-1.5 9 .5 2.5-2 5.5-2 9-.5v12.5c-3.5-1.5-6.5-1.5-9 .5-2.5-2-5.5-2-9-.5zM12 5v13M8 22h8\"/></symbol>",
].join("");

export type IconName =
  | "i-hoje"
  | "i-semana"
  | "i-mes"
  | "i-ano"
  | "i-dinheiro"
  | "i-tempo"
  | "i-metas"
  | "i-salas"
  | "i-ajustes"
  | "i-lua"
  | "i-erro"
  | "i-importar"
  | "i-cal-vencimento"
  | "i-cal-fatura-fecha"
  | "i-entrada"
  | "i-saida"
  | "i-parcela"
  | "i-estorno"
  | "i-cambio"
  | "i-atencao"
  | "i-concluido"
  | "i-revisado"
  | "i-importado"
  | "i-arquivo"
  | "i-banco"
  | "i-chevron"
  | "i-copia"
  | "categoria-assinaturas"
  | "categoria-casa-manutencao"
  | "categoria-educacao"
  | "categoria-lazer"
  | "categoria-mercado"
  | "categoria-moradia"
  | "categoria-presentes"
  | "categoria-restaurantes"
  | "categoria-saude"
  | "categoria-transporte"
  | "categoria-viagens"
  | "categoria-roupas"
  | "categoria-compras"
  | "categoria-software"
  | "categoria-internet"
  | "categoria-eletronicos"
  | "categoria-impostos"
  | "categoria-taxas"
  | "categoria-animais"
  | "categoria-cuidados"
  | "categoria-esportes"
  | "categoria-identificar"
  | "i-circulo"
  | "i-conexao"
  | "i-grafico"
  | "i-musica"
  | "i-conversa"
  | "i-etiqueta"
  | "i-faisca"
  | "i-pulseira"
  | "i-info"
  | "i-tarefa"
  | "i-habito"
  | "i-caminho"
  | "i-area"
  | "i-diario";

/** Folha de símbolos, uma vez por página, no topo da casca. O HTML injetado é só a constante
 *  acima, escrita neste arquivo; nenhum dado de fora entra aqui. */
export function IconSprite() {
  return (
    <svg width="0" height="0" className="icon-sprite" aria-hidden="true" focusable="false">
      <defs dangerouslySetInnerHTML={{ __html: SYMBOLS }} />
    </svg>
  );
}

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true" focusable="false">
      <use href={`#${name}`} />
    </svg>
  );
}
