import { arrivalSeconds, demoFare, driverFor, fleet } from "./fleet"
import type { AxiosAdapter } from "axios"
import type { Trip, TripStatus } from "@/types/trip"
import type { DriverStatus, Vehicle } from "@/types/driver"
import type { Buyer } from "@/features/payment/types"
import type { Rating } from "@/features/ratings/types"
import type { TripPointPayload } from "@/features/trips/api"
import { demoEmail, driverEmail, demoPassword, origin, places } from "./demo"
import { distanceMeters } from "./geo"
import { AppError } from "./errors"

const time = (offset = 0) => new Date(Date.now() + offset).toISOString()
const id = () => Date.now().toString(36)
const points = (index: number) => ({
	pickupLatitude: origin.latitude, pickupLongitude: origin.longitude,
	destinationLatitude: places[index].latitude, destinationLongitude: places[index].longitude
})

function estimate(p: TripPointPayload) {
	const a = [p.pickupLongitude, p.pickupLatitude]
	const b = [p.destinationLongitude, p.destinationLatitude]
	const meters = Math.round(1.35 * distanceMeters(
		{ latitude: a[1], longitude: a[0] }, { latitude: b[1], longitude: b[0] }
	))
	return {
		distanceMeters: meters, durationSeconds: Math.round(120 + meters / 7),
		fare: Math.round(65 + meters * 0.032), currency: "TRY",
		geometry: { type: "LineString", coordinates: [a, [(a[0]+b[0])/2, a[1]], b] }
	}
}

function ride(p: TripPointPayload, driving: boolean, days = 0): Trip {
	const offset = -days * 86400000
	return {
		...p, id: days ? "ride-00" + days : id(), fare: estimate(p).fare,
		customerId: driving ? "rider" : "me", driverId: driving ? "me" : "efe",
		createdAt: time(offset), startedAt: days ? time(offset+120000) : null,
		completedAt: days ? time(offset+960000) : null, cancelledAt: null,
		status: days ? "COMPLETED" : "DRIVER_ASSIGNED"
	}
}

function createDemo() {
	const user = { id: "me", firstName: "Deniz", lastName: "Yılmaz", email: demoEmail,
		role: "ROLE_USER", countryCode: "+90", phoneNumber: "5550000000" }
	let status: DriverStatus = "OFFLINE"
	let vehicles: Vehicle[] = [{ id: "car", make: "Toyota", model: "Corolla",
		year: 2024, color: "Beyaz", licensePlate: "22 RYD 26" }]
	const profile = { ratingAverage: null, ratingCount: 0, isVerified: true, createdAt: time(-31536000000) }
	let buyer: Buyer | null = { id: "buyer", name: user.firstName, surname: user.lastName,
		email: demoEmail, city: "Edirne", country: "Türkiye", gsmNumber: null }
	let cards = [{ id: "visa", alias: "Visa", lastFour: "4242", isDefault: true, createdAt: time() }]
	let ratings: Rating[] = []
	let trips = [ride(points(0), false, 1), ride(points(1), false, 2), ride(points(2), false, 3),
		ride(points(1), true, 4), ride(points(0), true, 5)]
	let active: Trip | null = null
	let offering = false
	let destinationIndex = 2

	function change(next: TripStatus) {
		if (!active) throw new AppError("Aktif yolculuk yok.")
		active = { ...active, status: next }
		if (next === "IN_PROGRESS") active.startedAt = time()
		const result = active
		if (next === "COMPLETED" || next === "CANCELLED") {
			if (next === "COMPLETED") result.completedAt = time()
			else result.cancelledAt = time()
			if (result.driverId === "me") status = "OFFLINE"
			trips = [result, ...trips]
			active = null
		}
		return result
	}

	const adapter: AxiosAdapter = async config => {
		const path = config.url?.replace("/api/", "") ?? ""
		const [, key, sub, action] = path.split("/")
		const method = config.method
		const body = config.data ? JSON.parse(config.data) : {}
		const page = (items: unknown[]) => {
			const { page = 0, size = 20 } = config.params ?? {}
			return { content: items.slice(page*size, (page+1)*size), page, size,
				totalElements: items.length, totalPages: Math.ceil(items.length/size) }
		}
		function respond() {
			if (path === "auth/login" || path === "auth/register") {
				const email = path === "auth/login" ? body.email.trim().toLowerCase() : demoEmail
				if (path === "auth/login" && (![demoEmail, driverEmail].includes(email) || body.password !== demoPassword))
					throw new AppError("Demo e-postasını ve şifreyi kontrol et.", 401)
				user.email = email
				user.role = email === driverEmail ? "ROLE_DRIVER" : "ROLE_USER"
				user.firstName = email === driverEmail ? "Kerem" : "Deniz"
				return { accessToken: "demo", refreshToken: "demo" }
			}
			if (path === "auth/logout") {
				handle = createDemo()
				return null
			}
			const driving = user.role === "ROLE_DRIVER"
			if (!driving && (path.startsWith("drivers/me") || path.startsWith("trip/offers/") ||
				path === "trip/history/driver" || key === "arrived" || sub === "rider"))
				throw new AppError("Sürücü hesabı gerekli.", path === "drivers/me" ? 404 : 403)
			if (driving && (path === "trip" || path === "trip/history" || path.startsWith("card") ||
				path.startsWith("payments/") || path === "buyer" || path.startsWith("ratings")))
				throw new AppError("Yolcu hesabı gerekli.", 403)
			if (path === "users/me/password") throw new AppError("Demo şifresi değiştirilemez.")
			if (path === "users/me") {
				if (method === "put") {
					const { firstName, lastName, countryCode, phoneNumber } = body
					Object.assign(user, { firstName, lastName, countryCode, phoneNumber })
				}
				return { ...user }
			}
			if (path === "drivers/me/status") {
				status = body.status
				offering = status === "AVAILABLE"
			}
			if (sub === "vehicles") {
				if (method === "delete") vehicles = vehicles.filter(v => v.id !== action)
				if (method === "post") {
					const vehicle = { ...body, id: id() }
					vehicles = [...vehicles, vehicle]
					return vehicle
				}
				return vehicles
			}
			if (path.startsWith("drivers/")) {
				if (key === "me") return { ...user, ...profile, userId: user.id, status, vehicles }
				const d = driverFor(key)
				if (!d) throw new AppError("Sürücü bulunamadı.", 404)
				return { ...user, ...profile, id: key, userId: key, firstName: d.firstName, lastName: d.lastName,
					email: key + "@example.com", status: "ON_TRIP", vehicles: [d.vehicle] }
			}
			if (path === "locations/drivers/nearby") {
				const { lat, lon, limit } = config.params
				return fleet.slice(0, limit).map(d => ({
					driverId: d.id, latitude: lat + d.x, longitude: lon + d.y,
					distanceKm: Math.hypot(d.x * 111, d.y * 83), bearing: null, speed: 0, lastSeen: time()
				}))
			}
			if (path.startsWith("locations/")) return null
			if (active?.customerId === "me") {
				const age = Date.now() - Date.parse(active.createdAt)
				if (active.startedAt && Date.now() - Date.parse(active.startedAt) >= 20000) change("COMPLETED")
				else if (age >= arrivalSeconds(active.driverId) * 1000 && active.status === "DRIVER_ASSIGNED")
					change("DRIVER_ARRIVED")
			}
			if (path === "trip/active") return active
			if (path === "trip/history/driver") return page(trips.filter(t => t.driverId === "me"))
			if (path === "trip/history") return page(trips.filter(t => t.customerId === "me"))
			if (path === "trip/estimate" || path === "trip/route") return estimate(body)
			if (path === "trip/offers/current") {
				if (!offering || active) return null
				const quote = estimate(points(destinationIndex))
				return {
					offerId: "offer-" + destinationIndex, tripId: "next", driverId: "me",
					duration: 120, expiresAt: time(20000), fare: quote.fare,
					pickup: origin.address, destination: places[destinationIndex].displayName.split(",")[0]
				}
			}
			if (action === "accept" || action === "reject") {
				if (!offering || sub !== "offer-" + destinationIndex)
					throw new AppError("Bu istek artık geçerli değil.")
				if (action === "reject") {
					destinationIndex = (destinationIndex + 1) % (places.length - 1)
					return null
				}
			}
			if (path === "trip" || action === "accept") {
				if (active) throw new AppError("Önce mevcut yolculuğunu bitir.")
				offering = false
				if (action === "accept") status = "ON_TRIP"
				active = action === "accept" ? ride(points(destinationIndex), true) : ride(body, false)
				if (action === "accept") destinationIndex = (destinationIndex + 1) % (places.length - 1)
				if (action !== "accept") {
					const selected = driverFor(body.driverId) ?? fleet[0]
					active.driverId = selected.id
					active.fare = demoFare(active.fare, selected.category)
				}
				return active
			}
			if (sub === "rider") return { id: "rider", firstName: "Ada", lastName: "Demir",
				countryCode: "+90", phoneNumber: "5550000001" }
			if (path.startsWith("trip/")) {
				if (key === "cancel") return change("CANCELLED")
				if (key === "arrived") return change("DRIVER_ARRIVED")
				if (key === "start") {
					if (active?.id !== sub || active.status !== "DRIVER_ARRIVED") throw new AppError("Sürücü henüz gelmedi.")
					return change("IN_PROGRESS")
				}
				if (key === "complete") return change("COMPLETED")
				const trip = active?.id === key ? active : trips.find(t => t.id === key)
				if (!trip || (driving ? trip.driverId : trip.customerId) !== user.id)
					throw new AppError("Yolculuk bulunamadı.", 404)
				return trip
			}
			if (path === "buyer") {
				if (method === "delete") { buyer = null; cards = [] }
				if (method === "post") buyer = { id: "buyer", name: body.name, surname: body.surname,
					email: body.email, gsmNumber: body.gsmNumber, city: body.city, country: body.country }
				return buyer
			}
			if (path.startsWith("card")) {
				if (method === "post") {
					const card = { id: id(), alias: body.cardAlias, lastFour: body.cardNumber.slice(-4),
						isDefault: !cards.length, createdAt: time() }
					cards = [...cards, card]
					return card
				}
				if (method === "delete") cards = cards.filter(c => c.id !== key)
				if (method === "patch" || !cards.some(c => c.isDefault))
					cards = cards.map((c,i) => ({ ...c, isDefault: method === "patch" ? c.id === key : i === 0 }))
				return method === "patch" ? cards.find(c => c.id === key) : cards
			}
			if (path.startsWith("payments/")) {
				const payments = trips.filter(t => t.customerId === "me" && t.completedAt).map(t => ({
					id: "pay-" + t.id, tripId: t.id, passengerId: "me", amount: t.fare, currency: "TRY",
					status: "SUCCESS", createdAt: t.completedAt, updatedAt: t.completedAt,
					iyzicoPaymentId: null, conversationId: null, errorCode: null, errorMessage: null
				}))
				return key === "me" ? page(payments) : payments.find(p => p.tripId === sub || p.id === key)
			}
			if (path.startsWith("ratings")) {
				if (action === "average") return null
				if (method === "delete") ratings = ratings.filter(r => r.id !== key)
				if (method === "post") {
					const rated = trips.find(t => t.id === body.tripId)
					if (rated?.status !== "COMPLETED" || rated.driverId !== body.driverId)
						throw new AppError("Önce yolculuğunu tamamla.")
					const rating = { ...body, id: id(), customerId: "me", createdAt: time() }
					ratings = [...ratings, rating]
					return rating
				}
				if (method === "put") {
					ratings = ratings.map(r => r.id === body.ratingId ? { ...r, ...body, comment: body.comment ?? null } : r)
					return ratings.find(r => r.id === body.ratingId)
				}
				if (key === "driver") return ratings.filter(r => r.driverId === sub)
				return key === "customer" ? ratings : ratings.find(r => r.id === key)
			}
			throw new AppError("Demo modunda kullanılamıyor.")
		}
		return { config, data: respond(), headers: {}, status: 200, statusText: "OK" }
	}
	return adapter
}

let handle = createDemo()
export const demoAdapter: AxiosAdapter = config => handle(config)
