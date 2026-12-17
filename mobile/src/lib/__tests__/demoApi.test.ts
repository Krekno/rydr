import { create } from "axios"
import { demoAdapter } from "../demoApi"
import { demoEmail, driverEmail, demoPassword, origin, places } from "../demo"

const api = create({ adapter: demoAdapter })
afterEach(async () => {
	await api.post("/api/auth/logout")
	jest.useRealTimers()
})

test("demo login isolates the two account roles", async () => {
	await expect(api.post("/api/auth/login", { email: demoEmail, password: "wrong" })).rejects.toThrow()
	await api.post("/api/auth/login", { email: demoEmail, password: demoPassword })
	expect((await api.get("/api/users/me")).data.email).toBe(demoEmail)
	expect((await api.get("/api/users/me")).data.role).toBe("ROLE_USER")
	await expect(api.get("/api/drivers/me")).rejects.toMatchObject({ status: 404 })
	await expect(api.get("/api/trip/history/driver")).rejects.toMatchObject({ status: 403 })
	await api.post("/api/auth/logout")
	await api.post("/api/auth/login", { email: driverEmail, password: demoPassword })
	expect((await api.get("/api/users/me")).data.role).toBe("ROLE_DRIVER")
	expect((await api.get("/api/drivers/me")).data.isVerified).toBe(true)
	await expect(api.post("/api/trip", {})).rejects.toMatchObject({ status: 403 })
	await expect(api.get("/api/trip/ride-001")).rejects.toMatchObject({ status: 404 })
	await expect(api.get("/api/card")).rejects.toMatchObject({ status: 403 })
})

test("rider gets a matching receipt and can comment on the completed trip", async () => {
	jest.useFakeTimers()
	const points = { pickupLatitude: origin.latitude, pickupLongitude: origin.longitude,
		destinationLatitude: places[0].latitude, destinationLongitude: places[0].longitude }
	const estimate = (await api.post("/api/trip/estimate", points)).data
	const trip = (await api.post("/api/trip", { ...points, driverId: "selin" })).data
	expect(trip.fare).toBe(Math.round(estimate.fare * 1.35))
	expect(trip.driverId).toBe("selin")
	expect((await api.get("/api/drivers/selin")).data.vehicles[0].model).toBe("Superb")
	await expect(api.post("/api/trip/start/" + trip.id)).rejects.toThrow()
	jest.advanceTimersByTime(18000)
	expect((await api.get("/api/trip/" + trip.id)).data.status).toBe("DRIVER_ARRIVED")
	await api.post("/api/trip/start/" + trip.id)
	jest.advanceTimersByTime(20000)
	expect((await api.get("/api/trip/" + trip.id)).data.status).toBe("COMPLETED")
	expect((await api.get("/api/payments/trip/" + trip.id)).data.amount).toBe(trip.fare)
	await api.post("/api/ratings", { tripId: trip.id, driverId: trip.driverId, comment: "Çok iyi" })
	expect((await api.get("/api/ratings/driver/selin")).data[0].comment).toBe("Çok iyi")
	expect((await api.get("/api/ratings/customer")).data[0].score).toBeUndefined()
})

test("driver can accept and complete a request", async () => {
	await api.post("/api/auth/login", { email: driverEmail, password: demoPassword })
	await api.patch("/api/drivers/me/status", { status: "AVAILABLE" })
	const first = (await api.get("/api/trip/offers/current")).data
	await api.post("/api/trip/offers/" + first.offerId + "/reject")
	const offer = (await api.get("/api/trip/offers/current")).data
	expect(offer.destination).not.toBe(first.destination)
	await expect(api.post("/api/trip/offers/" + first.offerId + "/accept")).rejects.toThrow()
	const trip = (await api.post("/api/trip/offers/" + offer.offerId + "/accept")).data
	expect(trip.fare).toBe(offer.fare)
	for (const step of ["arrived", "start", "complete"]) await api.post("/api/trip/" + step + "/" + trip.id)
	expect((await api.get("/api/trip/history/driver")).data.content[0].id).toBe(trip.id)
	expect((await api.get("/api/trip/active")).data).toBeNull()
})

test("nearby fleet and scooter fare follow the requested pickup", async () => {
	const params = { lat: 41.68, lon: 26.55, limit: 14 }
	const nearby = (await api.get("/api/locations/drivers/nearby", { params })).data
	expect(nearby).toHaveLength(13)
	expect(Math.abs(nearby[0].latitude - params.lat)).toBeLessThan(0.01)
	const points = { pickupLatitude: params.lat, pickupLongitude: params.lon,
		destinationLatitude: 41.66, destinationLongitude: 26.53 }
	const base = (await api.post("/api/trip/estimate", points)).data.fare
	const trip = (await api.post("/api/trip", { ...points, driverId: "ada" })).data
	expect(trip.fare).toBe(Math.round(base * 0.55))
	expect((await api.get("/api/drivers/ada")).data.vehicles[0].model).toBe("PCX")
})
