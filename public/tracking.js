const statusLabels = {
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

const tracking = document.querySelector("#tracking");
const statusElement = document.querySelector("#order-status");
const connection = document.querySelector("#connection");
let request;
let stream;

function showStatus(order) {
  statusElement.textContent = statusLabels[order.status];
  statusElement.dataset.status = order.status;
}

async function followOrder(id) {
  const path = "/orders/" + id;
  const controller = new AbortController();
  request = controller;
  connection.hidden = true;
  statusElement.textContent = "Chargement…";
  delete statusElement.dataset.status;

  try {
    const response = await fetch(path, { signal: controller.signal });
    if (response.status === 404) {
      statusElement.textContent = "Commande introuvable.";
      return;
    }
    if (!response.ok) {
      throw new Error("Chargement de la commande impossible.");
    }
    const order = await response.json();
    if (controller.signal.aborted) {
      return;
    }
    showStatus(order);
  } catch {
    if (!controller.signal.aborted) {
      statusElement.textContent = "Impossible de charger la commande.";
    }
    return;
  }

  const source = new EventSource(path + "/events");
  stream = source;

  function updateStatus(event) {
    showStatus(JSON.parse(event.data));
  }

  source.addEventListener("order-status", updateStatus);
  source.addEventListener("order-cancelled", updateStatus);
  source.addEventListener("open", () => {
    connection.hidden = true;
  });
  source.addEventListener("error", () => {
    connection.textContent = source.readyState === EventSource.CLOSED
      ? "Suivi en direct indisponible."
      : "Connexion interrompue. Reconnexion en cours…";
    connection.hidden = false;
  });
}

const selectedOrder = new URLSearchParams(window.location.search).get("orderId");
if (selectedOrder !== null) {
  const id = Number(selectedOrder);
  tracking.hidden = false;

  if (/^\d+$/.test(selectedOrder) && Number.isSafeInteger(id) && id > 0) {
    document.querySelector("#order-id").value = id;
    document.querySelector("#order-number").textContent = "#" + id;
    followOrder(id);

    window.addEventListener("pagehide", () => {
      request?.abort();
      stream?.close();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        followOrder(id);
      }
    });
  } else {
    statusElement.textContent = "Numéro de commande invalide.";
  }
}
