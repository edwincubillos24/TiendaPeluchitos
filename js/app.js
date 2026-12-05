/**
 * Peluchitos.com — Lógica de inventario con Firebase Firestore
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js';
import {
    getFirestore,
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

// Pega aquí las credenciales de tu proyecto desde Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyAfZgObSTbvkZkxERLYIFN9SMqLAjE6pQ4",
  authDomain: "peluchitoscom-f18ae.firebaseapp.com",
  projectId: "peluchitoscom-f18ae",
  storageBucket: "peluchitoscom-f18ae.firebasestorage.app",
  messagingSenderId: "10335476773",
  appId: "1:10335476773:web:88e9141930428b8bb0b3cc"
};

const COLECCION_PELUCHES = 'peluches';

let db = null;
let pelucheAEliminarId = null;

/* ==========================================================================
   Referencias del DOM
   ========================================================================== */

const dom = {
    btnNuevoPeluche: document.getElementById('btn-nuevo-peluche'),
    btnAgregarVacio: document.getElementById('btn-agregar-vacio'),

    seccionLista: document.getElementById('seccion-lista'),
    contadorInventario: document.getElementById('contador-inventario'),
    estadoVacio: document.getElementById('estado-vacio'),
    contenedorLista: document.getElementById('contenedor-lista'),
    listaPeluches: document.getElementById('lista-peluches'),
    templatePelucheItem: document.getElementById('template-peluche-item'),

    seccionCrear: document.getElementById('seccion-crear'),
    formCrear: document.getElementById('form-crear'),
    crearNombre: document.getElementById('crear-nombre'),
    crearExistencia: document.getElementById('crear-existencia'),
    crearPrecio: document.getElementById('crear-precio'),
    btnGuardarCrear: document.getElementById('btn-guardar-crear'),
    btnCerrarCrear: document.getElementById('btn-cerrar-crear'),
    btnCancelarCrear: document.getElementById('btn-cancelar-crear'),

    seccionModificar: document.getElementById('seccion-modificar'),
    formModificar: document.getElementById('form-modificar'),
    modificarId: document.getElementById('modificar-id'),
    modificarNombre: document.getElementById('modificar-nombre'),
    modificarExistencia: document.getElementById('modificar-existencia'),
    modificarPrecio: document.getElementById('modificar-precio'),
    btnGuardarModificar: document.getElementById('btn-guardar-modificar'),
    btnCerrarModificar: document.getElementById('btn-cerrar-modificar'),
    btnCancelarModificar: document.getElementById('btn-cancelar-modificar'),

    dialogEliminar: document.getElementById('dialog-eliminar'),
    eliminarNombreItem: document.getElementById('eliminar-nombre-item'),
    btnCancelarEliminar: document.getElementById('btn-cancelar-eliminar'),
    btnConfirmarEliminar: document.getElementById('btn-confirmar-eliminar')
};

/* ==========================================================================
   Navegación entre secciones
   ========================================================================== */

/**
 * Muestra únicamente la sección indicada y oculta las demás vistas principales.
 * @param {HTMLElement | null} seccionDestino
 */
function mostrarSeccion(seccionDestino) {
    const secciones = [dom.seccionLista, dom.seccionCrear, dom.seccionModificar];
    secciones.forEach((seccion) => {
        if (!seccion) return;
        seccion.classList.toggle('hidden', seccion !== seccionDestino);
    });
}

/**
 * Extrae los datos de un ítem del listado para edición o eliminación.
 * @param {HTMLElement | null} itemElemento
 * @returns {{id: string, nombre: string, existencia: number | string, precio: number | string} | null}
 */
function obtenerDatosDesdeItem(itemElemento) {
    if (!itemElemento) return null;

    const id = itemElemento.dataset.id || '';
    const nombre = itemElemento.dataset.nombre
        || itemElemento.querySelector('.item-nombre')?.textContent.trim()
        || '';
    const existenciaTexto = itemElemento.dataset.existencia
        || itemElemento.querySelector('.item-existencia')?.textContent.trim()
        || '';
    const precioTexto = itemElemento.dataset.precio
        || itemElemento.querySelector('.item-precio')?.textContent.trim()
        || '';

    const existencia = Number.parseInt(existenciaTexto.replace(/[^\d-]/g, ''), 10);
    const precio = Number.parseFloat(precioTexto.replace(/[^0-9.-]/g, ''));

    return {
        id,
        nombre,
        existencia: Number.isNaN(existencia) ? '' : existencia,
        precio: Number.isNaN(precio) ? '' : precio
    };
}

/* ==========================================================================
   Conexión a Firebase
   ========================================================================== */

/**
 * Inicializa la aplicación de Firebase y la instancia de Firestore.
 */
function inicializarFirebase() {
    if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
        console.warn('Firebase aún no está configurado. Completa firebaseConfig en js/app.js.');
        return;
    }

    try {
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
    } catch (error) {
        console.error('Error al inicializar Firebase:', error);
    }
}

/* ==========================================================================
   Sección 1: Lista de peluches
   ========================================================================== */

/**
 * Da formato monetario al precio de un peluche.
 * @param {number} precio
 * @returns {string}
 */
function formatearPrecio(precio) {
    const numero = Number(precio);
    if (Number.isNaN(numero)) return '$0.00';
    return `$${numero.toFixed(2)}`;
}

/**
 * Obtiene el listado de peluches desde Firebase.
 */
async function obtenerPeluches() {
    if (!db) {
        renderizarListaPeluches([]);
        return;
    }

    try {
        const snapshot = await getDocs(collection(db, COLECCION_PELUCHES));
        const peluches = snapshot.docs.map((docSnap) => {
            const datos = docSnap.data();
            return {
                id: docSnap.id,
                nombre: datos.nombre ?? '',
                existencia: Number(datos.existencia ?? 0),
                precio: Number(datos.precio ?? 0)
            };
        });

        peluches.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
        renderizarListaPeluches(peluches);
    } catch (error) {
        console.error('Error al obtener los peluches de Firestore:', error);
        renderizarListaPeluches([]);
        alert('No se pudo cargar el inventario desde Firebase.');
    }
}

/**
 * Renderiza la lista de peluches en el DOM o muestra el estado vacío.
 * @param {Array<{id: string, nombre: string, existencia: number, precio: number}>} peluches
 */
function renderizarListaPeluches(peluches = []) {
    if (dom.contadorInventario) {
        const total = peluches.length;
        dom.contadorInventario.textContent = total === 1 ? '1 ítem' : `${total} ítems`;
    }

    if (!dom.listaPeluches) return;
    dom.listaPeluches.innerHTML = '';

    if (peluches.length === 0) {
        dom.estadoVacio?.classList.remove('hidden');
        dom.contenedorLista?.classList.add('hidden');
        return;
    }

    dom.estadoVacio?.classList.add('hidden');
    dom.contenedorLista?.classList.remove('hidden');

    if (!dom.templatePelucheItem) return;

    const fragmento = document.createDocumentFragment();

    peluches.forEach((peluche) => {
        const clon = dom.templatePelucheItem.content.cloneNode(true);
        const item = clon.querySelector('.inventory-item');
        const nombreEl = clon.querySelector('.item-nombre');
        const precioEl = clon.querySelector('.item-precio');
        const existenciaEl = clon.querySelector('.item-existencia');

        if (item) {
            item.dataset.id = peluche.id;
            item.dataset.nombre = peluche.nombre;
            item.dataset.existencia = String(peluche.existencia);
            item.dataset.precio = String(peluche.precio);
        }

        if (nombreEl) nombreEl.textContent = peluche.nombre;
        if (precioEl) precioEl.textContent = formatearPrecio(peluche.precio);

        if (existenciaEl) {
            existenciaEl.textContent = peluche.existencia === 1
                ? '1 unidad'
                : `${peluche.existencia} unidades`;

            if (peluche.existencia === 0) {
                existenciaEl.classList.add('is-empty');
            } else if (peluche.existencia <= 5) {
                existenciaEl.classList.add('is-low');
            }
        }

        fragmento.appendChild(clon);
    });

    dom.listaPeluches.appendChild(fragmento);
}

/* ==========================================================================
   Sección 2: Crear nuevo peluche
   ========================================================================== */

/**
 * Muestra el formulario para crear un nuevo peluche.
 */
function abrirSeccionCrear() {
    dom.formCrear?.reset();
    mostrarSeccion(dom.seccionCrear);
    dom.crearNombre?.focus();
}

/**
 * Oculta el formulario de creación de peluche y regresa al listado.
 */
function cerrarSeccionCrear() {
    dom.formCrear?.reset();
    mostrarSeccion(dom.seccionLista);
}

/**
 * Valida los campos de nombre, existencia y precio de un formulario de peluche.
 * @param {HTMLFormElement | null} form
 * @param {HTMLInputElement | null} nombreEl
 * @param {HTMLInputElement | null} existenciaEl
 * @param {HTMLInputElement | null} precioEl
 * @returns {{nombre: string, existencia: number, precio: number} | null}
 */
function validarDatosPeluche(form, nombreEl, existenciaEl, precioEl) {
    if (form && !form.reportValidity()) {
        return null;
    }

    const nombre = nombreEl?.value.trim() ?? '';
    const existencia = Number.parseInt(existenciaEl?.value ?? '', 10);
    const precio = Number.parseFloat(precioEl?.value ?? '');

    if (!nombre || Number.isNaN(existencia) || existencia < 0 || Number.isNaN(precio) || precio < 0) {
        alert('Por favor ingresa un nombre válido, existencia (0 o mayor) y precio (0 o mayor).');
        return null;
    }

    return { nombre, existencia, precio };
}

/**
 * Guarda un nuevo peluche en Firebase (Nombre, existencia y precio).
 * @param {SubmitEvent} evento
 */
async function crearPeluche(evento) {
    evento.preventDefault();

    const datos = validarDatosPeluche(
        dom.formCrear,
        dom.crearNombre,
        dom.crearExistencia,
        dom.crearPrecio
    );
    if (!datos) return;

    if (!db) {
        alert('Firebase aún no está configurado. Agrega tu firebaseConfig en js/app.js.');
        return;
    }

    if (dom.btnGuardarCrear) {
        dom.btnGuardarCrear.disabled = true;
        dom.btnGuardarCrear.textContent = 'Guardando...';
    }

    try {
        await addDoc(collection(db, COLECCION_PELUCHES), {
            ...datos,
            creadoEn: serverTimestamp()
        });

        cerrarSeccionCrear();
        await obtenerPeluches();
    } catch (error) {
        console.error('Error al guardar el peluche en Firestore:', error);
        alert('No se pudo guardar el peluche. Revisa la consola y las reglas de Firestore.');
    } finally {
        if (dom.btnGuardarCrear) {
            dom.btnGuardarCrear.disabled = false;
            dom.btnGuardarCrear.textContent = 'Guardar peluche';
        }
    }
}

/* ==========================================================================
   Sección 3: Modificar peluche
   ========================================================================== */

/**
 * Abre el formulario de edición precargado con los datos del peluche.
 * @param {{id: string, nombre: string, existencia: number | string, precio: number | string}} [peluche]
 */
function abrirSeccionModificar(peluche = {}) {
    if (dom.modificarId) dom.modificarId.value = peluche.id ?? '';
    if (dom.modificarNombre) dom.modificarNombre.value = peluche.nombre ?? '';
    if (dom.modificarExistencia) dom.modificarExistencia.value = peluche.existencia ?? '';
    if (dom.modificarPrecio) dom.modificarPrecio.value = peluche.precio ?? '';

    mostrarSeccion(dom.seccionModificar);
    dom.modificarNombre?.focus();
}

/**
 * Oculta el formulario de edición de peluche y regresa al listado.
 */
function cerrarSeccionModificar() {
    dom.formModificar?.reset();
    if (dom.modificarId) dom.modificarId.value = '';
    mostrarSeccion(dom.seccionLista);
}

/**
 * Actualiza los datos de un peluche existente en Firebase.
 * @param {SubmitEvent} evento
 */
async function modificarPeluche(evento) {
    evento.preventDefault();

    const id = dom.modificarId?.value.trim() ?? '';
    if (!id) {
        alert('No se encontró el identificador del peluche a modificar.');
        return;
    }

    const datos = validarDatosPeluche(
        dom.formModificar,
        dom.modificarNombre,
        dom.modificarExistencia,
        dom.modificarPrecio
    );
    if (!datos) return;

    if (!db) {
        alert('Firebase aún no está configurado. Agrega tu firebaseConfig en js/app.js.');
        return;
    }

    if (dom.btnGuardarModificar) {
        dom.btnGuardarModificar.disabled = true;
        dom.btnGuardarModificar.textContent = 'Guardando...';
    }

    try {
        await updateDoc(doc(db, COLECCION_PELUCHES, id), {
            ...datos,
            actualizadoEn: serverTimestamp()
        });

        cerrarSeccionModificar();
        await obtenerPeluches();
    } catch (error) {
        console.error('Error al actualizar el peluche en Firestore:', error);
        alert('No se pudo actualizar el peluche. Revisa la consola y las reglas de Firestore.');
    } finally {
        if (dom.btnGuardarModificar) {
            dom.btnGuardarModificar.disabled = false;
            dom.btnGuardarModificar.textContent = 'Guardar cambios';
        }
    }
}

/* ==========================================================================
   Sección 4: Eliminar peluche (Dialog de confirmación)
   ========================================================================== */

/**
 * Abre el diálogo de confirmación para eliminar un peluche.
 * @param {{id: string, nombre: string}} [peluche]
 */
function abrirDialogoEliminar(peluche = {}) {
    pelucheAEliminarId = peluche.id || null;

    if (dom.eliminarNombreItem) {
        dom.eliminarNombreItem.textContent = peluche.nombre || 'este peluche';
    }

    if (dom.dialogEliminar && !dom.dialogEliminar.open) {
        dom.dialogEliminar.showModal();
    }
}

/**
 * Cierra el diálogo de confirmación de eliminación.
 */
function cerrarDialogoEliminar() {
    if (dom.dialogEliminar?.open) {
        dom.dialogEliminar.close();
    }
    pelucheAEliminarId = null;
}

/**
 * Elimina el peluche seleccionado de Firebase tras confirmar en el diálogo.
 */
async function confirmarEliminarPeluche() {
    if (!pelucheAEliminarId) {
        cerrarDialogoEliminar();
        return;
    }

    if (!db) {
        alert('Firebase aún no está configurado. Agrega tu firebaseConfig en js/app.js.');
        return;
    }

    if (dom.btnConfirmarEliminar) {
        dom.btnConfirmarEliminar.disabled = true;
        dom.btnConfirmarEliminar.textContent = 'Eliminando...';
    }

    try {
        await deleteDoc(doc(db, COLECCION_PELUCHES, pelucheAEliminarId));
        cerrarDialogoEliminar();
        await obtenerPeluches();
    } catch (error) {
        console.error('Error al eliminar el peluche en Firestore:', error);
        alert('No se pudo eliminar el peluche. Revisa la consola y las reglas de Firestore.');
    } finally {
        if (dom.btnConfirmarEliminar) {
            dom.btnConfirmarEliminar.disabled = false;
            dom.btnConfirmarEliminar.textContent = 'Eliminar';
        }
    }
}

/* ==========================================================================
   Inicialización de eventos
   ========================================================================== */

/**
 * Maneja los clics delegados en los botones de editar y eliminar de la lista.
 * @param {MouseEvent} evento
 */
function manejarAccionesLista(evento) {
    const botonEditar = evento.target.closest('.icon-btn-edit');
    if (botonEditar) {
        const item = botonEditar.closest('.inventory-item');
        abrirSeccionModificar(obtenerDatosDesdeItem(item));
        return;
    }

    const botonEliminar = evento.target.closest('.icon-btn-delete');
    if (botonEliminar) {
        const item = botonEliminar.closest('.inventory-item');
        abrirDialogoEliminar(obtenerDatosDesdeItem(item));
    }
}

/**
 * Registra los listeners de botones, formularios y acciones de la interfaz.
 */
function inicializarEventos() {
    // Navegación hacia Crear nuevo peluche
    dom.btnNuevoPeluche?.addEventListener('click', abrirSeccionCrear);
    dom.btnAgregarVacio?.addEventListener('click', abrirSeccionCrear);
    dom.btnCerrarCrear?.addEventListener('click', cerrarSeccionCrear);
    dom.btnCancelarCrear?.addEventListener('click', cerrarSeccionCrear);
    dom.formCrear?.addEventListener('submit', crearPeluche);

    // Navegación hacia Modificar peluche
    dom.btnCerrarModificar?.addEventListener('click', cerrarSeccionModificar);
    dom.btnCancelarModificar?.addEventListener('click', cerrarSeccionModificar);
    dom.formModificar?.addEventListener('submit', modificarPeluche);

    // Acciones de Editar y Eliminar en cada ítem de la lista
    dom.listaPeluches?.addEventListener('click', manejarAccionesLista);

    // Navegación del diálogo de confirmación de eliminación
    dom.btnCancelarEliminar?.addEventListener('click', cerrarDialogoEliminar);
    dom.btnConfirmarEliminar?.addEventListener('click', confirmarEliminarPeluche);

    // Cerrar el diálogo al hacer clic fuera de su contenido (backdrop) y limpiar estado al cerrar
    dom.dialogEliminar?.addEventListener('click', (evento) => {
        if (evento.target === dom.dialogEliminar) {
            cerrarDialogoEliminar();
        }
    });
    dom.dialogEliminar?.addEventListener('close', () => {
        pelucheAEliminarId = null;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    inicializarFirebase();
    inicializarEventos();
    obtenerPeluches();
});
