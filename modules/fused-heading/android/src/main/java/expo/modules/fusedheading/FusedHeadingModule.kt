package expo.modules.fusedheading

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.location.DeviceOrientation
import com.google.android.gms.location.DeviceOrientationListener
import com.google.android.gms.location.DeviceOrientationRequest
import com.google.android.gms.location.FusedOrientationProviderClient
import com.google.android.gms.location.LocationServices
import com.google.android.gms.tasks.Task
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.launch
import kotlin.math.abs

// Compass heading from the Play services Fused Orientation Provider. One
// registration is shared by all JS handles (ref count), paused in background.
class FusedHeadingModule : Module() {
  // All state is touched on the main thread only.
  private var client: FusedOrientationProviderClient? = null
  private val listener = DeviceOrientationListener { onOrientation(it) }
  // Starts that succeeded or are still pending, minus stops.
  private var users = 0
  // Current FOP request (pending or active); null while not requested.
  private var registration: Task<Void>? = null
  private var inBackground = false
  private var lastEmitMs = 0L
  private var lastHeading: Float? = null

  override fun definition() = ModuleDefinition {
    Name("FusedHeading")

    Events("onHeading")

    AsyncFunction("start") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null || !isAvailable(context)) {
        promise.resolve(false)
        return@AsyncFunction
      }
      if (inBackground) {
        // Counted now, requested on OnActivityEntersForeground.
        users++
        promise.resolve(true)
        return@AsyncFunction
      }
      val task = registration ?: request(context)
      if (task == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      // Count before completion so another handle's stop cannot remove the
      // pending registration; undone on failure.
      users++
      task.addOnCompleteListener {
        if (it.isSuccessful) {
          // Let the next sample through so this caller gets a fresh value.
          lastHeading = null
        } else {
          if (users > 0) users--
          if (users == 0) removeUpdates()
        }
        promise.resolve(it.isSuccessful)
      }
    }.runOnQueue(Queues.MAIN)

    Function("stop") {
      appContext.mainQueue.launch {
        if (users > 0) users--
        if (users == 0) removeUpdates()
      }
    }

    OnActivityEntersBackground {
      inBackground = true
      removeUpdates()
    }

    OnActivityEntersForeground {
      inBackground = false
      val context = appContext.reactContext
      if (users > 0 && registration == null && context != null) {
        request(context)
      }
    }

    OnDestroy {
      // mainQueue is cancelled right after this hook, so post to the looper.
      Handler(Looper.getMainLooper()).post {
        users = 0
        removeUpdates()
      }
    }
  }

  private fun isAvailable(context: Context): Boolean {
    if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) != ConnectionResult.SUCCESS) {
      return false
    }
    val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return false
    return listOf(Sensor.TYPE_ACCELEROMETER, Sensor.TYPE_GYROSCOPE, Sensor.TYPE_MAGNETIC_FIELD)
      .all { sensors.getDefaultSensor(it) != null }
  }

  private fun request(context: Context): Task<Void>? {
    val fop = client ?: LocationServices.getFusedOrientationProviderClient(context).also { client = it }
    val request = DeviceOrientationRequest.Builder(DeviceOrientationRequest.OUTPUT_PERIOD_DEFAULT).build()
    val task = try {
      fop.requestOrientationUpdates(request, ContextCompat.getMainExecutor(context), listener)
    } catch (e: Exception) {
      return null
    }
    registration = task
    lastHeading = null
    task.addOnFailureListener {
      if (registration === task) registration = null
    }
    return task
  }

  private fun removeUpdates() {
    if (registration != null) {
      client?.removeOrientationUpdates(listener)
      registration = null
    }
  }

  private fun onOrientation(orientation: DeviceOrientation) {
    // A sample already queued on the main thread may arrive after removal.
    if (registration == null) return
    // Throttle bridge traffic; the first sample always passes.
    val heading = orientation.headingDegrees
    val now = SystemClock.elapsedRealtime()
    val last = lastHeading
    if (last != null) {
      val elapsed = now - lastEmitMs
      val moved = elapsed >= MIN_EMIT_INTERVAL_MS && angularDelta(last, heading) >= MIN_CHANGE_DEG
      if (!moved && elapsed < HEARTBEAT_MS) return
    }
    lastHeading = heading
    lastEmitMs = now
    sendEvent(
      "onHeading",
      mapOf(
        "heading" to heading.toDouble(),
        "errorDeg" to orientation.headingErrorDegrees.toDouble()
      )
    )
  }

  private fun angularDelta(a: Float, b: Float): Float {
    val d = abs(a - b) % 360f
    return if (d > 180f) 360f - d else d
  }

  companion object {
    private const val MIN_EMIT_INTERVAL_MS = 50L
    private const val MIN_CHANGE_DEG = 0.5f
    // Emit at least this often even when steady, so JS smoothing converges while standing still.
    private const val HEARTBEAT_MS = 250L
  }
}
