document.addEventListener('DOMContentLoaded', function () {
    if (location.hostname !== 'informati.cc' || !window.swetrix) return
    swetrix.init('DaO9FUYXi8eH', {
        apiURL: "https://api.analytics.plzhack.me/log",
    })
    swetrix.trackViews()
})
