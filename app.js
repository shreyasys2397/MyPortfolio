
(function () {
  "use strict";

  var app = angular.module("portfolioApp", []);

  app.controller("PortfolioController", ["$scope", "$window", function ($scope, $window) {

    var vm = this;

    vm.year = new Date().getFullYear();

    vm.tabs = [
      {id:"about",label:"About Me"},
      {id:"education",label:"Educational Qualification"},
      {id:"skills",label:"Tech Skills"},
      {id:"projects",label:"Projects"},
      {id:"certificates",label:"Certificates"},
      {id:"contact",label:"Contact Me"}
    ];

    vm.activeTab = "about";
    vm.menuOpen = false;
    vm.certificates = [];

    vm.skills = [
      {name:"C",icon:"C",note:"Programming fundamentals and problem solving"},
      {name:"C++",icon:"C+",note:"Object-oriented programming foundations"},
      {name:"HTML & CSS",icon:"</>",note:"Responsive page structure and styling"},
      {name:"JavaScript",icon:"JS",note:"Browser-side interactivity and logic"},
      {name:"AngularJS",icon:"A",note:"Single-page application fundamentals"},
      {name:"Java",icon:"J",note:"Core programming concepts"},
      {name:"Python Data Visualisation",icon:"Py",note:"Working with data and visual representation"},
      {name:"ROS 2",icon:"R",note:"Robotics middleware and simulation"}
    ];

    vm.login = {};
    vm.contact = {};
    vm.certForm = {category:"Course",is_published:true};

    vm.session = null;
    vm.isAdmin = false;
    vm.busy = false;

    vm.adminStatus = "";
    vm.contactStatus = "";
    vm.editingId = null;

    vm.formOpen = false;
    vm.viewer = null;

    var cfg = $window.PORTFOLIO_CONFIG || {};
    var supabase = null;

    if ($window.supabase && cfg.SUPABASE_URL &&
        cfg.SUPABASE_PUBLISHABLE_KEY &&
        cfg.SUPABASE_PUBLISHABLE_KEY.indexOf("PASTE_") !== 0) {

      supabase = $window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_PUBLISHABLE_KEY
      );
    }

    vm.setTab = function (id) {
      vm.activeTab = id;
    };

    vm.filteredCertificates = function () {
      return vm.certificates.filter(function (c) {

        var q = (vm.certSearch || "").toLowerCase();

        var matches = !q ||
          ((c.title || "") + " " +
           (c.issuer || "") + " " +
           (c.category || "")).toLowerCase().indexOf(q) >= 0;

        return matches &&
          (!vm.certCategory || c.category === vm.certCategory);
      });
    };

    function digest(fn) {
      $scope.$evalAsync(fn);
    }

    function notifyError(prefix, error) {

      var msg = error && error.message ? error.message : "";

      if (/failed to fetch|networkerror|load failed|fetch failed/i.test(msg)) {
        msg = "Cannot reach Supabase. Open the Supabase dashboard and restore the project if it is paused, confirm SUPABASE_URL in config.js, and turn off any ad blocker or VPN.";
      }

      vm.adminStatus = prefix + (msg ? ": " + msg : ".");
    }

    function checkConnection() {

      return $window.fetch(
        cfg.SUPABASE_URL + "/auth/v1/health",
        {
          headers: {
            apikey: cfg.SUPABASE_PUBLISHABLE_KEY
          }
        }
      )
      .then(function (r) {
        return r.status < 500;
      })
      .catch(function () {
        return false;
      });
    }

    vm.loadCertificates = function () {

      if (!supabase) return;

      supabase.from("certificates")
        .select("*")
        .eq("is_published", true)
        .order("issue_date", {ascending:false})
        .then(function (res) {

          digest(function () {
            if (!res.error) {
              vm.certificates = res.data || [];
            }
          });

        });
    };

    function renderPdf(buf) {

      var lib = $window.pdfjsLib;

      if (!lib) {
        throw new Error("PDF viewer failed to load");
      }

      lib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

      return lib.getDocument({data: buf}).promise.then(function (pdf) {

        digest(function () {
          if (vm.viewer) vm.viewer.loading = false;
        });

        var body = document.getElementById("viewerPages");

        if (!body) return;

        var chain = Promise.resolve();

        for (let n = 1; n <= pdf.numPages; n++) {

          chain = chain
            .then(function () {
              return pdf.getPage(n);
            })
            .then(function (page) {

              var vp = page.getViewport({scale: 1.6});

              var c = document.createElement("canvas");

              c.width = vp.width;
              c.height = vp.height;

              body.appendChild(c);

              return page.render({
                canvasContext: c.getContext("2d"),
                viewport: vp
              }).promise;

            });
        }

        return chain;
      });
    }

    vm.openCertificate = function (cert) {

      if (!supabase || !cert.file_path) return;

      vm.viewer = {
        title: cert.title,
        loading: true,
        error: "",
        src: ""
      };

      supabase.storage
        .from(cfg.STORAGE_BUCKET)
        .createSignedUrl(cert.file_path, 60)

        .then(function (res) {

          if (res.error) throw res.error;

          return $window.fetch(res.data.signedUrl);

        })

        .then(function (r) {

          if (!r.ok) {
            throw new Error("Could not load the file.");
          }

          return r.blob();

        })

        .then(function (blob) {

          if (cert.file_type === "pdf" ||
              blob.type === "application/pdf") {

            return blob.arrayBuffer().then(renderPdf);

          }

          digest(function () {

            if (vm.viewer) {

              vm.viewer.src = $window.URL.createObjectURL(blob);

              vm.viewer.loading = false;
            }

          });

        })

        .catch(function () {

          digest(function () {

            if (vm.viewer) {

              vm.viewer.loading = false;

              vm.viewer.error =
                "This certificate could not be opened right now.";

            }

          });

        });
    };

    vm.closeViewer = function () {

      if (vm.viewer && vm.viewer.src) {
        $window.URL.revokeObjectURL(vm.viewer.src);
      }

      vm.viewer = null;
    };

    $window.addEventListener("keydown", function (e) {

      if (!vm.viewer) return;

      if (e.key === "Escape") {
        digest(vm.closeViewer);
      }

      if ((e.ctrlKey || e.metaKey) &&
          ["s", "p", "u"].indexOf(e.key.toLowerCase()) >= 0) {

        e.preventDefault();
      }
    });

    vm.openForm = function () {

      vm.resetForm();

      vm.adminStatus = "";

      vm.formOpen = true;
    };

    vm.closeForm = function () {

      vm.resetForm();

      vm.formOpen = false;
    };

    // ADMIN LOGIN

    vm.signIn = function () {

      if (!supabase) {

        vm.adminStatus =
          "Add your Supabase publishable key in config.js first.";

        return;
      }

      vm.busy = true;
      vm.adminStatus = "Signing in...";

      checkConnection().then(function (reachable) {

        if (!reachable) {

          digest(function () {

            vm.busy = false;

            notifyError("Login failed", {
              message: "Failed to fetch"
            });

          });

          return;
        }

        return supabase.auth.signInWithPassword({
          email: vm.login.email,
          password: vm.login.password
        })

        .then(function (res) {

          digest(function () {

            vm.busy = false;

            if (res.error) {
              return notifyError("Login failed", res.error);
            }

            vm.session = res.data.session;

            vm.isAdmin =
              vm.session.user.id === cfg.ADMIN_UID;

            vm.adminStatus = vm.isAdmin
              ? "Signed in successfully."
              : "This account is not authorized.";

            // Automatically open admin dashboard after successful login
            if (vm.isAdmin) {

              vm.activeTab = "admin";

              vm.loadAdminCertificates();
            }

          });

        });

      }).catch(function (e) {

        digest(function () {

          vm.busy = false;

          notifyError("Login failed", e);

        });

      });
    };

    vm.signOut = function () {

      if (!supabase) return;

      supabase.auth.signOut().then(function () {

        digest(function () {

          vm.session = null;
          vm.isAdmin = false;

          vm.adminStatus = "Signed out.";

        });

      });
    };

    vm.loadAdminCertificates = function () {

      supabase.from("certificates")
        .select("*")
        .order("created_at", {ascending:false})

        .then(function (res) {

          digest(function () {

            if (res.error) {

              notifyError("Could not load certificates", res.error);

            } else {

              vm.certificates = res.data || [];

            }

          });

        });
    };

    vm.resetForm = function () {

      vm.editingId = null;

      vm.certForm = {
        category: "Course",
        is_published: true
      };

      var input = document.getElementById("certificateFile");

      if (input) {
        input.value = "";
      }
    };

    vm.editCertificate = function (cert) {

      vm.editingId = cert.id;

      vm.certForm = angular.copy(cert);

      if (cert.issue_date) {

        vm.certForm.issue_date =
          new Date(cert.issue_date + "T00:00:00");
      }

      vm.adminStatus = "Editing " + cert.title;

      vm.formOpen = true;
    };

    // ADD / UPDATE CERTIFICATE

    vm.saveCertificate = async function () {

      if (!supabase || !vm.isAdmin) return;

      vm.busy = true;

      vm.adminStatus = "Saving certificate...";

      try {

        if (!vm.certForm.title) {
          throw new Error("Enter a certificate title.");
        }

        if (!vm.certForm.category) {
          throw new Error("Select a certificate category.");
        }

        var fileInput =
          document.getElementById("certificateFile");

        var file = fileInput && fileInput.files[0];

        var payload = {

          title: vm.certForm.title,

          issuer: vm.certForm.issuer || null,

          category: vm.certForm.category || "Course",

          issue_date: vm.certForm.issue_date
            ? new Date(vm.certForm.issue_date)
                .toISOString().slice(0,10)
            : null,

          description: vm.certForm.description || null,

          is_published: !!vm.certForm.is_published

        };

        if (file) {

          var safeName = file.name.replace(
            /[^a-zA-Z0-9._-]/g,
            "_"
          );

          var path = Date.now() + "-" + safeName;

          var up = await supabase.storage
            .from(cfg.STORAGE_BUCKET)
            .upload(path, file, {upsert:false});

          if (up.error) throw up.error;

          payload.file_path = path;

          payload.file_type =
            file.type.indexOf("pdf") >= 0
              ? "pdf"
              : "image";
        }

        var result;

        if (vm.editingId) {

          result = await supabase.from("certificates")
            .update(payload)
            .eq("id", vm.editingId);

        } else {

          if (!payload.file_path) {
            throw new Error("Choose a certificate file before saving.");
          }

          result = await supabase.from("certificates")
            .insert(payload);
        }

        if (result.error) throw result.error;

        vm.adminStatus = "Certificate saved.";

        vm.resetForm();

        vm.formOpen = false;

        vm.loadAdminCertificates();

      } catch (e) {

        notifyError("Save failed", e);

      } finally {

        vm.busy = false;

        $scope.$applyAsync();

      }
    };

    // DELETE CERTIFICATE

    vm.deleteCertificate = async function (cert) {

      if (!$window.confirm(
        "Delete this certificate and its file?"
      )) return;

      try {

        var del = await supabase.from("certificates")
          .delete()
          .eq("id", cert.id);

        if (del.error) throw del.error;

        if (cert.file_path) {

          var rm = await supabase.storage
            .from(cfg.STORAGE_BUCKET)
            .remove([cert.file_path]);

          if (rm.error) throw rm.error;
        }

        vm.adminStatus = "Certificate deleted.";

        vm.loadAdminCertificates();

      } catch (e) {

        notifyError("Delete failed", e);

      }

      $scope.$applyAsync();
    };

    vm.sendContact = function () {

      var c = vm.contact;

      if (!c.name || !c.email || !c.message) {

        vm.contactStatus =
          "Please complete all fields.";

        return;
      }

      var subject = encodeURIComponent(
        "Portfolio enquiry from " + c.name
      );

      var body = encodeURIComponent(
        "Name: " + c.name +
        "\nEmail: " + c.email +
        "\n\n" + c.message
      );

      $window.location.href =
        "mailto:shreyasys2397@gmail.com?subject=" +
        subject + "&body=" + body;

      vm.contactStatus =
        "Your email app should open with the message prepared.";
    };

    // CHECK EXISTING SESSION

    if (supabase) {

      supabase.auth.getSession().then(function (res) {

        digest(function () {

          vm.session = res.data.session;

          vm.isAdmin = !!(
            vm.session &&
            vm.session.user.id === cfg.ADMIN_UID
          );

          if (vm.isAdmin) {

            vm.activeTab = "admin";

            vm.loadAdminCertificates();
          }

        });

      });

      supabase.auth.onAuthStateChange(function (_event, session) {

        digest(function () {

          vm.session = session;

          vm.isAdmin = !!(
            session &&
            session.user.id === cfg.ADMIN_UID
          );

          if (vm.isAdmin) {

            vm.activeTab = "admin";

            vm.loadAdminCertificates();
          }

        });

      });

      vm.loadCertificates();
    }

  }]);

})();
