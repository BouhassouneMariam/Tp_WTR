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

function isTerminalStatus(status) {
  return status === "delivered" || status === "cancelled";
}

async function loadOrder(path, signal) {
  const response = await fetch(path, { signal, cache: "no-store" });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Chargement de la commande impossible.");
  }
  return response.json();
}

async function followOrder(id) {
  const path = "/orders/" + id;
  const controller = new AbortController();
  request = controller;
  connection.hidden = true;
  statusElement.textContent = "Chargement…";
  delete statusElement.dataset.status;

  try {
    const order = await loadOrder(path, controller.signal);
    if (controller.signal.aborted) {
      return;
    }
    if (!order) {
      statusElement.textContent = "Commande introuvable.";
      return;
    }
    showStatus(order);
    if (isTerminalStatus(order.status)) {
      return;
    }
  } catch {
    if (!controller.signal.aborted) {
      statusElement.textContent = "Impossible de charger la commande.";
    }
    return;
  }

  const source = new EventSource(path + "/events");
  stream = source;

  function updateStatus(event) {
    const order = JSON.parse(event.data);
    showStatus(order);
    if (isTerminalStatus(order.status)) {
      source.close();
      connection.hidden = true;
    }
  }

  source.addEventListener("order-status", updateStatus);
  source.addEventListener("order-cancelled", updateStatus);
  source.addEventListener("open", () => {
    connection.hidden = true;
  });
  source.addEventListener("error", async () => {
    if (source.readyState === EventSource.CLOSED) {
      const order = await loadOrder(path, controller.signal).catch(() => null);
      if (controller.signal.aborted) {
        return;
      }
      if (order && isTerminalStatus(order.status)) {
        showStatus(order);
        connection.hidden = true;
        return;
      }
      connection.textContent = "Suivi en direct indisponible.";
    } else {
      connection.textContent = "Connexion interrompue. Reconnexion en cours…";
    }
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
