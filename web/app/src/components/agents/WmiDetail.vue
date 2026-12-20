<template>
  <div class="scroll" :style="{ 'max-height': tabHeight - 10 }">
    <div v-for="i in info" :key="i + uid()">
      <div v-for="j in i" :key="j + uid()">
        <div v-for="(v, k) in j" :key="v + uid()">
          <span class="text-overline">{{
            $t("wmiDetail.keyLabel", { k })
          }}</span>
          <!-- 046 (UI-D05): el valor de inventario es un dato, no una acción: chip neutro y monoespaciado.
               V2-G01 (enmienda 2026-11-11): antes era `!esFecha(v)`, o sea la
               fecha se iba a Archivo. La enmienda invirtió ese caso: una MARCA
               DE TIEMPO compacta es un valor y va entera en mono, y nombra
               «su insignia» como sitio dedicado. Lo que sigue en Archivo es la
               fecha SOLA, sin hora, que es interfaz. De ahí `esFechaSinHora`. -->
          <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F11): el q-badge de una línea
               (nowrap) con PNPDeviceID o rutas de 60–80 caracteres desplazaba el
               panel entero sin rastro. Multilínea: el valor mono va entero con
               scroll propio y el nombre pliega. -->
          <q-badge
            multi-line
            class="q-ml-sm text-caption obs-chip-neutral obs-wmi__valor"
            :class="
              !esFechaSinHora(v) && !esNombre(k, v, j)
                ? 'mono obs-token-entero'
                : 'obs-pliega'
            "
            >{{ v }}</q-badge
          >
          <q-btn
            v-if="!!v"
            size="sm"
            class="q-ml-xs"
            flat
            round
            icon="content_copy"
            @click="copyValueToClip(v)"
          >
            <q-tooltip>{{ $t("wmiDetail.copyToClipboard") }}</q-tooltip>
          </q-btn>
        </div>
      </div>
      <q-separator v-if="info.length > 1" />
    </div>
  </div>
</template>

<script>
import { copyToClipboard } from "quasar";
import { notifySuccess } from "@/utils/notify";
// composition imports
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import { uid } from "quasar";
import { esIdentificador, esPalabra } from "@/utils/tipografia";

export default {
  name: "WmiDetail",
  props: { info: !Object, seccion: { type: String, default: "" } },
  setup(props) {
    // setup vuex
    const store = useStore();
    const { t } = useI18n();
    const tabHeight = computed(() => store.state.tabHeight);

    function copyValueToClip(val) {
      copyToClipboard(val).then(() => {
        notifySuccess(t("wmiDetail.copiedToClipboard"));
      });
    }

    // 046 (UI-D01): las fechas quedan en Archivo; el resto de valores es dato (mono).
    // V2-G01: sólo la fecha SOLA es interfaz. Si trae hora es una marca de
    // tiempo, y la enmienda del 2026-11-11 la manda entera a JetBrains Mono.
    // Medido: 63 insignias del inventario WMI salían en Archivo con ISO crudo
    // (`0001-01-01T00:00:00Z`, `2026-09-23T14:29:21.5-03:00`), mientras 1066
    // insignias no-ISO de la MISMA clase salían en mono.
    function esFechaSinHora(v) {
      return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    }

    // V2-G01 (2026-11-20): nombres, estados y palabras van en Archivo. Por
    // valor: lo hecho solo de palabras (esPalabra). Por clave: las propiedades
    // WMI que guardan un NOMBRE aunque traigan dígitos —el nombre de equipo
    // (enmienda 2026-11-14: el hostname no es valor dedicado), el usuario, la
    // organización, el nombre del SO con su versión, la arquitectura «64 bits»
    // y la lista de idiomas—.
    const CLAVES_NOMBRE = new Set([
      "CSName",
      "DNSHostName",
      "SystemName",
      "UserName",
      "RegisteredUser",
      // Censo de las 487 claves WMI de staging (2026-12-19): estas mostraban la
      // misma clave en dos familias según trajera o no un dígito («cajero09» en
      // mono y «seba» en Archivo). Persona, grupo de trabajo, fabricante y
      // rótulo de zócalo son nombres por su ranura ⇒ Archivo.
      "PrimaryOwnerName",
      "Workgroup",
      "Manufacturer",
      "DeviceLocator",
      "SocketDesignation",
      // Lote AW sobre afb9e8c: «BANK 0» salía en Archivo y «P0 CHANNEL A» en Mono.
      "BankLabel",
      "Tag",
      "Organization",
      "OSArchitecture",
      "MUILanguages",
      "BuildType",
      "NetConnectionID",
      // Valor ENUMERADO («Ethernet 802.3»): interfaz (enmienda 2026-11-21 B).
      "AdapterType",
      // Nombre del dispositivo o del procesador gráfico (tanda 118dece): es
      // nombre, no modelo ⇒ Archivo en todas las instancias.
      "ProductName",
      "VideoProcessor",
      // Lote Q (6077156): idiomas del firmware, como MUILanguages del SO, y
      // nombres que elige un administrador (dominio, ámbito WINS, sufijos DNS).
      "CurrentLanguage",
      "LanguageEdition",
      "ListOfLanguages",
      "DNSDomain",
      "WINSScopeID",
      "DNSDomainSuffixSearchOrder",
    ]);
    // Claves cuyo valor es SIEMPRE un identificador generado (clase 10) o un
    // nombre de clase WMI: todos los hermanos van en mono, aunque alguno salga
    // hecho solo de letras («NdisWan» junto a «vmxnet3ndis6»).
    const CLAVES_DATO = new Set([
      "ServiceName",
      "PNPDeviceID",
      "DeviceID",
      "SettingID",
      "GUID",
      // Direcciones de red (tanda 118dece, I-339): valores dedicados aunque
      // lleguen como arreglo ⇒ mono.
      "IPAddress",
      "IPSubnet",
      "DefaultIPGateway",
      "DNSServerSearchOrder",
      // 🔴 V2-G01 (tanda 6077156): BIOSVersion es la lista de VERSIONES del
      // firmware (clase 2), hermana de Version y SMBIOSBIOSVersion, que ya iban
      // en mono; como llega en arreglo, la regla de «arreglo de nombres» la
      // mandaba a Archivo.
      "BIOSVersion",
      // 🔴 V2-G01 (tanda wf_f8895506-9ae sobre 3fc50c0): VideoModeDescription es
      // la resolución del modo de video («1528 x 694 x 4294967296 colores»,
      // clase 7) y OEMStringArray trae los identificadores que graba el
      // fabricante (un hash SHA1 incluido, clase 10). Por el sufijo o por llegar
      // en arreglo caían en Archivo.
      "VideoModeDescription",
      "OEMStringArray",
      // Mismo censo: identificador de pieza, serie, inventario, SKU y modelo
      // (clases 7 y 10) van en mono también cuando salen hechos solo de letras
      // («SHARETRONIC», «Latitude»). «None» o «To Be Filled By O.E.M.» no son
      // valor: los manda a Archivo MARCADOR_AUSENCIA.
      "PartNumber",
      "SerialNumber",
      "AssetTag",
      "ChassisSKUNumber",
      "SystemFamily",
      "Product",
      // Lote Q (6077156): direcciones, rutas y listas de códigos por RANURA.
      // Sus instancias vacías (null, "", []) caían unas en Archivo y otras en
      // mono: la misma ranura en dos familias.
      "MACAddress",
      "DHCPServer",
      "WINSPrimaryServer",
      "WINSSecondaryServer",
      "DatabasePath",
      "WINSHostLookupFile",
      "IPSecPermitTCPPorts",
      "IPSecPermitUDPPorts",
      "IPSecPermitIPProtocols",
    ]);
    // V2-G01 (tanda 2026-11-22, enmienda B): valores ENUMERADOS por WMI —el
    // nombre de clase («Win32_Processor»), el rol («CPU»), el estado («OK»)—
    // son interfaz y van en Archivo; la clase 10 es solo para identificadores
    // GENERADOS.
    const CLAVES_ENUMERADAS = new Set([
      "CreationClassName",
      "CSCreationClassName",
      "SystemCreationClassName",
      "Role",
      "Status",
      // Lote Q (6077156): enumerados de WMI («x64-based PC», «IP», «Unknown»).
      "SystemType",
      "NameFormat",
      "CompressionMethod",
    ]);
    // V2-G01 (2026-11-21): en un dispositivo PnP (la instancia trae
    // PNPDeviceID) el Name, Caption, Description o Model es su MODELO de
    // hardware (clase 7) y va en mono aunque sea solo palabras: la tanda sobre
    // 6a1ef85 midió «WAN Miniport (SSTP)» en Archivo junto a «WAN Miniport
    // (IKEv2)» en mono, en la misma clave.
    // V2-G01 (lote G01, familia 3 aprobada 2026-11-24): el Name, Caption o
    // Description de un dispositivo PnP es su DESCRIPCIÓN («Disk drive», «WAN
    // Miniport (IKEv2)», «Standard USB … - 1.20 (Microsoft)»), con versión
    // embebida a veces ⇒ Archivo. Solo Model queda como modelo (clase 7).
    const CLAVES_MODELO = new Set(["Model"]);
    const CLAVES_DESCRIPCION_PNP = new Set(["Name", "Caption", "Description"]);
    // Tanda 118dece: una instancia es dispositivo si TRAE la clave PNPDeviceID
    // (aunque valga null, como Win32_Processor) o si su clase es de hardware.
    const CLASES_DISPOSITIVO = new Set([
      "Win32_Processor",
      "Win32_VideoController",
      "Win32_NetworkAdapter",
      "Win32_DiskDrive",
    ]);
    // Sondas 78f5e53: el agente manda la sección de gráficos SIN PNPDeviceID
    // ni CreationClassName, así que la instancia se reconoce también por la
    // sección del inventario en que vive.
    // 🔴 V2-G01 (tanda 6077156): Name/Caption/Description de Win32_BIOS son
    // también la ranura de DESCRIPCIÓN, como en cpu y en los dispositivos PnP
    // (enmiendas 2026-11-24 C y 2026-11-29 A: decide la ranura, no que el valor
    // «parezca» una versión). Salían en mono porque traen dígitos.
    const SECCIONES_DESCRIPCION = new Set(["bios", "os"]);
    // Lote Q (6077156): ranuras de PROSA descriptiva (ErrorDescription,
    // OtherFamilyDescription, SupportContactDescription, ErrorMethodology,
    // PrimaryOwnerContact, SlotLayout, ConfigOptions…). Vacías salían en mono
    // porque `esPalabra("")` es falso: decidía el contenido, no la ranura.
    const RANURA_PROSA =
      /(Description|Descriptions|Methodology|Contact|Layout|ConfigOptions)$/;
    const SECCIONES_DISPOSITIVO = new Set([
      "cpu",
      "usb",
      "disk",
      "graphics",
      "desktop_monitor",
      "network_adapter",
    ]);
    function esDispositivo(j) {
      return (
        !!j &&
        typeof j === "object" &&
        (Object.prototype.hasOwnProperty.call(j, "PNPDeviceID") ||
          CLASES_DISPOSITIVO.has(j.CreationClassName) ||
          SECCIONES_DISPOSITIVO.has(props.seccion))
      );
    }
    // V2-G01 (tanda 5809d7e): un RÓTULO de zócalo o de enumeración de WMI
    // —palabra(s) + índice: «CPU0», «DesktopMonitor1», «VideoController1»,
    // «Physical Memory 0», «RAM slot #0», «CPU 0»— no es un identificador
    // GENERADO (la clase 10 quedó solo para esos, enmienda 2026-11-20 B) ⇒
    // Archivo. Va antes de CLAVES_DATO porque DeviceID trae las dos formas: el
    // PNPDeviceID, la ruta \\.\PHYSICALDRIVE0 y el índice suelto «0» no
    // calzan con el patrón y siguen en mono.
    // Enmienda 2026-11-29 B: DeviceID va en mono por su ranura (clase 10),
    // también cuando vale «CPU0» o «VideoController1».
    const CLAVES_ROTULO_ZOCALO = new Set(["Name"]);
    // Lo que escribe un fabricante cuando no grabó el dato (enmienda 2026-11-29 C).
    const MARCADOR_AUSENCIA =
      /^(?:none|invalid|n\/a|not specified|default string|sku number|(?:to be )?fill(?:ed)? by o\.?e\.?m\.?)$/i;
    const ROTULO_ZOCALO = /^\p{L}+(?: \p{L}+)* ?#?\d+$/u;
    function esNombre(k, v, j) {
      const clave = String(k);
      if (typeof v === "string" && MARCADOR_AUSENCIA.test(v.trim())) return true;
      // El Name del producto es el MODELO del equipo («Latitude 7420», clase 7);
      // el Caption y el Name del equipo son su hostname, que WMI repite en
      // mayúsculas («LENOVOG480») y por eso no calzaba con DNSHostName.
      if (props.seccion === "comp_sys_prod" && clave === "Name") return false;
      if (props.seccion === "comp_sys" && /^(?:Name|Caption)$/.test(clave))
        return true;
      if (
        CLAVES_ROTULO_ZOCALO.has(clave) &&
        typeof v === "string" &&
        ROTULO_ZOCALO.test(v)
      )
        return true;
      if (CLAVES_DATO.has(clave)) return false;
      if (CLAVES_NOMBRE.has(clave)) return true;
      if (CLAVES_ENUMERADAS.has(clave)) return true;
      if (typeof v === "string" && /^(CIM|Win32)_\w+$/.test(v)) return true;
      // I-336: Model es modelo de hardware (clase 7) traiga o no PNPDeviceID.
      if (CLAVES_MODELO.has(clave)) return false;
      // V2-G01 (tanda 03a22d2): la ranura decide (enmiendas 2026-11-24 C y
      // 2026-11-29 B). Name/Caption/Description de un dispositivo PnP van en
      // Archivo aunque WMI repita ahí la ruta «\\.\PHYSICALDRIVE0»; la ruta en
      // su ranura propia (DeviceID) sigue en mono por CLAVES_DATO.
      // 🔴 V2-G01 (tanda wf_09998b8f-910 sobre 44cfc5c, decisión del usuario
      // 2026-12-10): el Name de Win32_OperatingSystem es un valor crudo
      // compuesto «Caption|C:\\Windows|\\Device\\Harddisk0\\Partition3» que trae
      // dos rutas (clase 5) ⇒ mono. El Caption («Microsoft Windows 10 Pro»)
      // sigue siendo el nombre del SO, en Archivo.
      if (
        typeof v === "string" &&
        /\|(?:[A-Za-z]:\\|\\Device\\)/.test(v)
      )
        return false;
      if (esDispositivo(j) && CLAVES_DESCRIPCION_PNP.has(clave)) return true;
      if (
        SECCIONES_DESCRIPCION.has(props.seccion) &&
        CLAVES_DESCRIPCION_PNP.has(clave)
      )
        return true;
      if (RANURA_PROSA.test(clave)) return true;
      // Ruta de dispositivo fuera de esas ranuras: dato ⇒ mono.
      if (typeof v === "string" && v.startsWith("\\\\")) return false;
      // El mismo rótulo descriptivo del adaptador aparece fuera de PnP con su
      // índice delante («[00000003] WAN Miniport (IKEv2)», en
      // Win32_NetworkAdapterConfiguration): sigue siendo descripción ⇒ Archivo.
      if (
        CLAVES_DESCRIPCION_PNP.has(clave) &&
        typeof v === "string" &&
        /^\[\d+\]\s/.test(v)
      )
        return true;
      // Tanda 5809d7e: en esa misma sección (network_config) la Description
      // viene SIN índice («WAN Miniport (IKEv2)», «vmxnet3 Ethernet Adapter») y
      // la instancia no trae PNPDeviceID; los dígitos la mandaban a mono. Es
      // la descripción del adaptador (enmienda 2026-11-24 C) ⇒ Archivo.
      if (
        props.seccion === "network_config" &&
        clave === "Description" &&
        typeof v === "string" &&
        !esIdentificador(v)
      )
        return true;
      // Ruta, unidad o identificador compuesto: dato, aunque no traiga dígitos.
      if (esIdentificador(v)) return false;
      // El hostname es nombre (enmienda 2026-11-14) también cuando WMI lo
      // repite como Caption o Name de Win32_ComputerSystem.
      // Lote Q (6077156): con v null y DNSHostName null la comparación daba
      // verdadera y mandaba a Archivo cualquier ranura vacía de la instancia.
      if (j && v && [j.CSName, j.DNSHostName, j.SystemName].includes(v))
        return true;
      // El nombre del SO («Microsoft Windows 10 Pro») es un nombre con versión
      // embebida; el Caption de una CPU es especificación y sigue en mono.
      const so = typeof v === "string" && /^Microsoft Windows\b/.test(v);
      // L-280: un arreglo de CÓDIGOS numéricos crudos (BiosCharacteristics,
      // PowerManagementCapabilities, Capabilities) es clase 12 ⇒ mono; el
      // resto de arreglos (listas de nombres) sigue en Archivo.
      const codigos =
        Array.isArray(v) &&
        v.length > 0 &&
        v.every(
          (n) =>
            typeof n === "number" || (typeof n === "string" && /^\d+$/.test(n)),
        );
      return esPalabra(v) || (Array.isArray(v) && !codigos) || so;
    }

    return {
      esNombre,
      esFechaSinHora,
      tabHeight,
      uid,
      copyValueToClip,
    };
  },
};
</script>
