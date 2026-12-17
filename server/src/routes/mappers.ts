// Shared PostgreSQL row -> API model mappers.
// Used by both the REST routes and the live simulation patches so every
// client receives exactly the same shape.

export function toIso(d: Date | string | null | undefined): string {
  if (!d) return '';
  if (d instanceof Date) return d.toISOString();
  return String(d);
}

export function mapFlightRow(r: any) {
  return {
    flightId: r.flight_id,
    airlineName: r.airline_name,
    airlineCode: r.airline_code,
    origin: r.origin,
    destination: r.destination,
    scheduledDepartureAt: toIso(r.scheduled_departure_at),
    estimatedDepartureAt: toIso(r.estimated_departure_at),
    scheduledArrivalAt: toIso(r.scheduled_arrival_at),
    estimatedArrivalAt: toIso(r.estimated_arrival_at),
    aircraftType: r.aircraft_type,
    registration: r.registration,
    capacity: r.capacity,
    bookedSeats: r.booked_seats,
    status: r.status,
    delayMinutes: r.delay_minutes,
    delayReason: r.delay_reason,
    terminal: r.terminal,
    gate: r.gate,
    isInternational: r.is_international,
    distanceKm: r.distance_km,
    durationMinutes: r.duration_minutes,
    updatedAt: toIso(r.updated_at),
    isCargo: r.is_cargo,
    delayCategory: r.delay_category,
    loadFactor: r.load_factor,
    passengerCount: r.passenger_count,
    reliabilityScore: r.reliability_score,
    timeOfDay: r.time_of_day,
    dayOfWeek: r.day_of_week,
    overnight: r.overnight,
    season: r.season,
    routeType: r.route_type,
    raw: [],
  };
}

export function mapPassengerRow(r: any) {
  return {
    passengerId: r.passenger_id,
    profileId: r.profile_id,
    pnrCode: r.pnr_code,
    firstName: r.first_name,
    lastName: r.last_name,
    nationality: r.nationality,
    dateOfBirth: r.date_of_birth ? toIso(r.date_of_birth).slice(0, 10) : '',
    gender: r.gender,
    seat: r.seat,
    travelClass: r.travel_class,
    flightNumber: r.flight_number,
    checkInAt: toIso(r.check_in_at),
    boardingAt: toIso(r.boarding_at),
    gate: r.gate,
    minutesBeforeDeparture: r.minutes_before_departure,
    email: r.email,
    phone: r.phone,
    isSpecialAssistance: r.is_special_assistance,
    statusScore: r.status_score,
    isFrequentFlyer: r.is_frequent_flyer,
    cabinClass: r.cabin_class,
    age: r.age,
    ageBand: r.age_band,
    raw: [],
  };
}

export function mapBaggageRow(r: any) {
  return {
    baggageId: r.baggage_id,
    bagTag: r.bag_tag,
    flightNumber: r.flight_number,
    passengerPnrCode: r.passenger_pnr_code,
    weightKg: r.weight_kg,
    dimensions: r.dimensions,
    handlingStage: r.handling_stage,
    belt: r.belt,
    scannedAt: toIso(r.scanned_at),
    recordedAt: toIso(r.recorded_at),
    pieceCount: r.piece_count,
    status: r.status,
    isOversize: r.is_oversize,
    priorityScore: r.priority_score,
    area: r.area,
    handledAt: toIso(r.handled_at),
    isDelayed: r.is_delayed,
    note: r.note,
    raw: [],
  };
}

export function mapGateRow(r: any) {
  return {
    eventId: r.event_id,
    flightNumber: r.flight_number,
    gate: r.gate,
    terminal: r.terminal,
    eventType: r.event_type,
    eventAt: toIso(r.event_at),
    staffId: r.staff_id,
    durationMinutes: r.duration_minutes,
    category: r.category,
    isCritical: r.is_critical,
    message: r.message,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
    scheduledAt: toIso(r.scheduled_at),
    raw: [],
  };
}

export function mapSecurityRow(r: any) {
  return {
    screeningId: r.screening_id,
    name: `${r.pnr_code} (${r.passenger_id})`,
    department: r.checkpoint_scanner,
    role: r.clearance_status,
    screeningDate: toIso(r.screening_date),
    checkedInAt: toIso(r.checked_in_at),
    completedAt: toIso(r.completed_at),
    terminal: r.terminal,
    gate: r.gate,
    staffId: r.staff_id,
    queuePosition: r.queue_position,
    isEscalated: r.is_escalated,
    note: r.alert_note,
    reviewedAt: toIso(r.completed_at),
    language: r.shift_id,
    raw: [],
  };
}

export function mapMaintenanceRow(r: any) {
  return {
    workOrderId: r.work_order_id,
    aircraftRegistration: r.aircraft_registration,
    flightNumber: r.flight_number,
    workType: r.work_type,
    assetId: r.asset_id,
    openedAt: toIso(r.opened_at),
    closedAt: toIso(r.closed_at),
    priority: r.priority,
    severityScore: r.severity_score,
    issueDescription: r.issue_description,
    component: r.component,
    occurrenceCount: r.occurrence_count,
    staffId: r.staff_id,
    isDeferred: r.is_deferred,
    isCritical: r.is_critical,
    note: r.note,
    raw: [],
  };
}

export function mapRetailRow(r: any) {
  return {
    transactionId: r.transaction_id,
    staffId: r.staff_id,
    storeName: r.store_name,
    channel: r.channel,
    passengerPnrCode: r.passenger_pnr_code,
    flightNumber: r.flight_number,
    purchasedAt: toIso(r.purchased_at),
    itemName: r.item_name,
    quantity: r.quantity,
    grossAmount: r.gross_amount,
    netAmount: r.net_amount,
    paymentMethod: r.payment_method,
    currency: r.currency,
    discountAmount: r.discount_amount,
    terminal: r.terminal,
    location: r.location,
    isTaxFree: r.is_tax_free,
    raw: [],
  };
}

export function mapStaffRow(r: any) {
  return {
    staffId: r.staff_id,
    name: r.name,
    department: r.department,
    role: r.role,
    shiftDate: r.shift_date ? toIso(r.shift_date).slice(0, 10) : '',
    shiftStartAt: toIso(r.shift_start_at),
    shiftEndAt: toIso(r.shift_end_at),
    terminal: r.terminal,
    gate: r.gate,
    assignmentId: r.assignment_id,
    skillLevel: r.skill_level,
    isSupervisor: r.is_supervisor,
    note: r.note,
    lastReviewedAt: r.last_reviewed_at ? toIso(r.last_reviewed_at).slice(0, 10) : '',
    language: r.language,
    raw: [],
  };
}
